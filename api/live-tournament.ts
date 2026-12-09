import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { isBoardGame, type Action } from '../src/games/boardGames.ts';
import { createLiveTournament, LIVE_GAMES, LiveError, mutateLive, projectLive, type LiveState } from '../server/liveTournamentRules.ts';

type Request = IncomingMessage & { body?: unknown };
type Row = { state: LiveState; revision: number };
const maxBody = 4096;
const tournamentId = /^[A-Za-z0-9_-]{22}$/u;
const capability = /^[A-Za-z0-9_-]{22,64}$/u;
const operations = new Set(['start','move','join','cancel']);
const url = process.env.LIVE_DATABASE_URL || process.env.LIVE_POSTGRES_URL;
const hostKey = process.env.LIVE_TOURNAMENT_KEY;
const db = url && hostKey ? neon(url) : undefined;
let prepared: Promise<unknown> | undefined;

function schema() {
  if (!prepared && db) {
    prepared = db`CREATE TABLE IF NOT EXISTS oyun_kulubu_live_v1 (
      id text PRIMARY KEY, state jsonb NOT NULL, revision integer NOT NULL DEFAULT 0,
      expires_at timestamptz NOT NULL
    )`.catch(error=>{ prepared=undefined; throw error; });
  }
  return prepared;
}

function send(res: ServerResponse,status: number,data: object) {
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.end(JSON.stringify(data));
}

function equalSecret(input: unknown, expected: string) {
  if(typeof input!=='string'||input.length>128)return false;
  return timingSafeEqual(createHash('sha256').update(input).digest(),createHash('sha256').update(expected).digest());
}

async function parse(req: Request): Promise<Record<string,unknown>> {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw new LiveError(415,'JSON istek bekleniyor.');
  if (Number(req.headers['content-length'])>maxBody) throw new LiveError(413,'İstek çok büyük.');
  let body=req.body;
  if (body===undefined) {
    let size=0;
    const chunks: Buffer[]=[];
    for await(const raw of req) {
      const data=Buffer.isBuffer(raw)?raw:Buffer.from(raw);
      size+=data.length;
      if(size>maxBody)throw new LiveError(413,'İstek çok büyük.');
      chunks.push(data);
    }
    body=Buffer.concat(chunks).toString('utf8');
  }
  if (typeof body==='string') {
    if (Buffer.byteLength(body)>maxBody)throw new LiveError(413,'İstek çok büyük.');
    try {body=JSON.parse(body);}catch{throw new LiveError(400,'İstek düzgün okunamadı.');}
  }
  if(!body||typeof body!=='object'||Array.isArray(body))throw new LiveError(400,'İstek biçimi geçersiz.');
  if(Buffer.byteLength(JSON.stringify(body))>maxBody)throw new LiveError(413,'İstek çok büyük.');
  return body as Record<string,unknown>;
}

export default async function handler(req: Request, res: ServerResponse) {
  if(req.method!=='POST') {res.setHeader('Allow','POST');return send(res,405,{error:'POST gerekli.'});}
  try {
    if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) return send(res,403,{error:'Bu kaynaktan işlem yapılamaz.'});
    const data=await parse(req);
    if(data.kind==='availability'){
      if(!db) return send(res,200,{enabled:false});
      try{await db`SELECT 1`;return send(res,200,{enabled:true,games:LIVE_GAMES});}
      catch{return send(res,503,{enabled:false,error:'Veritabanı bağlantısı hazır değil.'});}
    }
    if(!db||!hostKey)return send(res,503,{error:'Canlı turnuva henüz etkin değil.'});
    if(data.kind==='create'){
      if(!equalSecret(data.accessKey,hostKey))return send(res,403,{error:'Düzenleyici anahtarı geçersiz.'});
      if(typeof data.game!=='string'||!isBoardGame(data.game)||typeof data.players!=='number')return send(res,400,{error:'Oyun veya oyuncu sayısı geçersiz.'});
      const created=createLiveTournament(data.game,data.players);
      const saved=await schema(); void saved;
      await db`DELETE FROM oyun_kulubu_live_v1 WHERE expires_at <= now()`;
      const [row]=await db`SELECT count(*)::int AS count FROM oyun_kulubu_live_v1`;
      if((row?.count ?? 0)>=48)return send(res,429,{error:'Geçici canlı turnuva sınırı dolu.'});
      await db`INSERT INTO oyun_kulubu_live_v1 (id,state,expires_at) VALUES (${created.state.id},${JSON.stringify(created.state)}::jsonb,${new Date(created.state.expiresAt).toISOString()}::timestamptz)`;
      return send(res,201,{view:projectLive(created.state,created.hostToken),hostToken:created.hostToken,playerTokens:created.playerTokens});
    }
    if(typeof data.id!=='string'||!tournamentId.test(data.id))return send(res,400,{error:'Turnuva bağlantısı geçersiz.'});
    if(data.token!==undefined && (typeof data.token!=='string'||!capability.test(data.token)))return send(res,403,{error:'Bu bağlantının yetkisi geçersiz.'});
    const token=typeof data.token==='string'?data.token:undefined;
    await schema();
    if(data.kind==='read'){
      const [result]=await db`SELECT state FROM oyun_kulubu_live_v1 WHERE id=${data.id} AND expires_at>now()` as Row[];
      return result ? send(res,200,{view:projectLive(result.state,token)}) : send(res,404,{error:'Turnuva bulunamadı veya bağlantının süresi doldu.'});
    }
    if(typeof data.kind!=='string'||!operations.has(data.kind)||!token)return send(res,403,{error:'Bu işlem için oyuncu veya düzenleyici bağlantısı gerekli.'});
    if(data.kind==='move' && (typeof data.matchId!=='string'||!/^r[0-9]{1,2}m[0-9]{1,2}$/.test(data.matchId)||!Number.isSafeInteger(data.revision)||
      (typeof data.move!=='number'&&typeof data.move!=='string')||(typeof data.move==='string'&&data.move.length>24)))return send(res,400,{error:'Hamle bilgisi geçersiz.'});
    for(let attempt=0;attempt<3;attempt++){
      const [result]=await db`SELECT state, revision FROM oyun_kulubu_live_v1 WHERE id=${data.id} AND expires_at>now()` as Row[];
      if(!result)return send(res,404,{error:'Turnuva bulunamadı veya bağlantının süresi doldu.'});
      const next=mutateLive(result.state,{kind:data.kind as 'start'|'move'|'join'|'cancel',token,matchId:data.matchId as string|undefined,revision:data.revision as number|undefined,move:data.move as Action|undefined});
      if(next===result.state)return send(res,200,{view:projectLive(next,token)});
      const changed=await db`UPDATE oyun_kulubu_live_v1 SET state=${JSON.stringify(next)}::jsonb, revision=revision+1 WHERE id=${data.id} AND revision=${result.revision} AND expires_at>now() RETURNING revision`;
      if(changed.length)return send(res,200,{view:projectLive(next,token)});
    }
    return send(res,409,{error:'Turnuva değişti. Güncel durumu görüp tekrar dene.'});
  } catch(error) {
    if(error instanceof LiveError)return send(res,error.status,{error:error.message});
    // Do not include provider errors, connection strings, body fields or seat tokens in logs.
    console.warn('Live tournament request could not reach its storage.');
    return send(res,503,{error:'Canlı turnuva hizmeti şu anda yanıt vermiyor.'});
  }
}
