import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, createHmac } from 'node:crypto';
import { cookieHeader, createTeacherCookie, hasTeacherSession, matchesTeacherSecret, teacherConfigured } from '../server/teacherSession.ts';
import { neon } from '@neondatabase/serverless';
import { isBoardGame, type Action } from '../src/games/boardGames.ts';
import { createStudentRoom, createTeacherRoom, joinStudentRoom, parseStudentLabel, LIVE_GAMES, LiveError, mutateLive, projectChessArchive, projectLive, projectManagedFixture, projectPublicFixture, projectTeacherPublication, projectRememberedStudentFixture, requiresTeacherSession, type FixtureDirectoryRow, type LiveMutation, type LiveState } from '../server/liveTournamentRules.ts';

import { normalizeStudentFixtureIds, PUBLIC_FIXTURE_LIMIT } from '../src/live/publicFixtures.ts';

type Request = IncomingMessage & { body?: unknown };
type Row = { state: LiveState; revision: number };
const maxBody = 4096;
const tournamentId = /^[A-Za-z0-9_-]{22}$/u;
const capability = /^[A-Za-z0-9_-]{22,64}$/u;
const operations = new Set(['start','move','cancel','prepare','reopen','remove-player','edit-teacher-room','rename-player','set-result','reshuffle']);
const teacherOperations=new Set(['edit-teacher-room','rename-player','set-result','reshuffle','publication-list','publication-set']);
const url = process.env.LIVE_DATABASE_URL || process.env.LIVE_POSTGRES_URL;
const teacherSecret=process.env.TEACHER_PANEL_SECRET;
const rateSalt = process.env.ROOM_RATE_SALT;
const db = url && rateSalt ? neon(url) : undefined;
let prepared: Promise<unknown> | undefined;

function schema() {
  if (!prepared && db) {
    prepared = db.transaction([
      db`SELECT pg_advisory_xact_lock(20261209)`,
      db`CREATE TABLE IF NOT EXISTS oyun_kulubu_rooms_v2 (
        id text PRIMARY KEY, invitation text UNIQUE NOT NULL, state jsonb NOT NULL,
        revision integer NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL
      )`,
      db`CREATE TABLE IF NOT EXISTS oyun_kulubu_room_limits_v2 (
        bucket text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
      )`,
    ]).catch(error=>{ prepared=undefined; throw error; });
  }
  return prepared;
}

const inviteHash = (code:string) => createHash('sha256').update(code).digest('hex');

async function canUseRoomAction(req:Request, action:'create'|'join'|'teacher-login'){
  if(!db || !rateSalt)return false;
  // Vercel controls the forwarded-for header on its public edge. Unknown sources share one bucket.
  const edgeIP=req.headers['x-vercel-forwarded-for'] ?? req.headers['x-forwarded-for'];
  const ip=(typeof edgeIP==='string'?edgeIP.split(',')[0].slice(0,64):'unknown').trim();
  const windowMs=action==='create'?900_000:600_000;
  const window=Math.floor(Date.now()/windowMs);
  const expiry=new Date((window+2)*windowMs).toISOString();
  const key=createHmac('sha256',rateSalt).update(action+':'+window+':'+ip).digest('hex');
  const cap=action==='teacher-login'?8:action==='create'?24:60;
  const row=await db`INSERT INTO oyun_kulubu_room_limits_v2 (bucket,hits,expires_at) VALUES (${key},1,${expiry}::timestamptz)
    ON CONFLICT (bucket) DO UPDATE SET hits=oyun_kulubu_room_limits_v2.hits+1
    WHERE oyun_kulubu_room_limits_v2.hits < ${cap} RETURNING hits`;
  return row.length>0;
}

function send(res: ServerResponse,status: number,data: object) {
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.end(JSON.stringify(data));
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

type ClassroomContext = {teacher:boolean; origin:string};

/** Node supplies an authenticated classroom role; Vercel uses its dedicated cookie. */
export async function handleLiveTournament(req:Request,res:ServerResponse,classroom?:ClassroomContext) {
  if(req.method!=='POST') {res.setHeader('Allow','POST');return send(res,405,{error:'POST gerekli.'});}
  try {
    if(req.headers.origin && (classroom ? req.headers.origin!==classroom.origin : new URL(req.headers.origin).host!==req.headers.host)) return send(res,403,{error:'Bu kaynaktan işlem yapılamaz.'});
    const data=await parse(req);
    const teacher=classroom?.teacher ?? hasTeacherSession(req.headers.cookie,teacherSecret);
    const managing=data.manage===true;
    const teacherRequired=()=>send(res,401,{error:'Bu işlem için öğretmen girişi gerekli.'});
    if(data.kind==='teacher-session')return send(res,200,{authorized:teacher});
    if(classroom&&(data.kind==='teacher-login'||data.kind==='teacher-logout'))
      return send(res,405,{error:'Bu yayında öğretmen oturumu sınıf sunucusundan açılır.'});
    if(data.kind==='teacher-logout'){
      res.setHeader('Set-Cookie',cookieHeader());
      return send(res,200,{authorized:false});
    }
    if(data.kind==='teacher-login'){
      if(!db||!teacherConfigured(teacherSecret))return send(res,503,{error:'Öğretmen girişi şu anda kullanılamıyor.'});
      await schema();
      if(!await canUseRoomAction(req,'teacher-login'))return send(res,429,{error:'Çok fazla giriş denemesi oldu. Biraz bekleyip tekrar dene.'});
      if(!matchesTeacherSecret(data.code,teacherSecret))return send(res,401,{error:'Öğretmen şifresi doğru değil.'});
      res.setHeader('Set-Cookie',createTeacherCookie(teacherSecret));
      return send(res,200,{authorized:true});
    }
    if(data.kind==='availability'){
      if(!db) return send(res,200,{enabled:false});
      try{await db`SELECT 1`;return send(res,200,{enabled:true,games:LIVE_GAMES});}
      catch{return send(res,503,{enabled:false,error:'Veritabanı bağlantısı hazır değil.'});}
    }
    if((data.kind==='create'&&data.mode==='teacher'||typeof data.kind==='string'&&teacherOperations.has(data.kind))&&!teacher)return teacherRequired();
    if((managing||data.kind==='delete-teacher-room')&&!teacher)return teacherRequired();
    const offlineDirectory=()=>send(res,200,{fixtures:[],ownFixtures:[],onlineAvailable:false,...(teacher&&{managedFixtures:[]})});
    if(!db){
      if(classroom&&data.kind==='public-fixtures')return offlineDirectory();
      return send(res,503,{error:'Öğrenci odaları şu anda kullanılamıyor.'});
    }
    if(data.kind==='publication-list'){
      await schema();
      const rows=await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
          state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
          state->'expiresAt' AS "expiresAt", state->'publicationHidden' AS hidden,
          jsonb_array_length(state->'playerHashes') AS "playerCount"
        FROM oyun_kulubu_rooms_v2
        WHERE expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb AND state->>'status'='finished'
        ORDER BY expires_at DESC, id
        LIMIT 96` as FixtureDirectoryRow[];
      return send(res,200,{publications:rows.map(row=>projectTeacherPublication(row)).filter(item=>item!==null)});
    }
    if(data.kind==='publication-set'){
      if(typeof data.id!=='string'||!tournamentId.test(data.id)||typeof data.hidden!=='boolean')
        return send(res,400,{error:'Turnuva veya yayın durumu geçersiz.'});
      await schema();
      const rows=await db`UPDATE oyun_kulubu_rooms_v2
        SET state=jsonb_set(state,'{publicationHidden}',to_jsonb(${data.hidden}::boolean),true),revision=revision+1
        WHERE id=${data.id} AND expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb
          AND state->>'status'='finished'
        RETURNING id`;
      if(!rows.length)return send(res,404,{error:'Yönetilebilir, tamamlanmış bir öğretmen turnuvası bulunamadı.'});
      return send(res,200,{hidden:data.hidden});
    }
    if(data.kind==='public-fixtures'){
      try {
      await schema();
      const managed=teacher?await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
          state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
          state->'expiresAt' AS "expiresAt", state->'publicationHidden' AS hidden, state->>'teacherTitle' AS title,
          jsonb_array_length(state->'playerHashes') AS "playerCount"
        FROM oyun_kulubu_rooms_v2
        WHERE expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb
        ORDER BY CASE state->>'status' WHEN 'active' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, expires_at DESC, id
        LIMIT 96` as FixtureDirectoryRow[]:undefined;
      const rows=await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
          state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
          state->'expiresAt' AS "expiresAt",
          jsonb_array_length(state->'playerHashes') AS "playerCount"
        FROM oyun_kulubu_rooms_v2
        WHERE expires_at>now() AND state->'studentRoom'->'teacher'='true'::jsonb
          AND state->'publicationHidden' IS DISTINCT FROM 'true'::jsonb
          AND (state->>'status' IN ('active','finished')
            OR (state->>'status'='waiting' AND state->'studentRoom'->'prepared'='true'::jsonb))
        ORDER BY CASE state->>'status' WHEN 'active' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, expires_at DESC, id
        LIMIT ${PUBLIC_FIXTURE_LIMIT}` as FixtureDirectoryRow[];
      const ownIds=normalizeStudentFixtureIds(data.ownIds);
      const ownRows=ownIds.length ? await db`SELECT id, state->>'game' AS game, state->>'status' AS status,
          state->'studentRoom'->'teacher' AS teacher, state->'studentRoom'->'prepared' AS prepared,
          state->'expiresAt' AS "expiresAt",
          jsonb_array_length(state->'playerHashes') AS "playerCount"
        FROM oyun_kulubu_rooms_v2
        WHERE id=ANY(${ownIds}::text[]) AND expires_at>now()
          AND jsonb_typeof(state->'studentRoom')='object'
          AND state->'studentRoom'->'teacher' IS DISTINCT FROM 'true'::jsonb
          AND state->>'status' IN ('active','finished')
        ORDER BY CASE state->>'status' WHEN 'active' THEN 0 ELSE 1 END, expires_at DESC, id` as FixtureDirectoryRow[] : [];
      return send(res,200,{
        ...(managed&&{managedFixtures:managed.map(row=>projectManagedFixture(row)).filter(item=>item!==null)}),
        fixtures:rows.map(row=>projectPublicFixture(row)).filter(item=>item!==null),
        ownFixtures:ownRows.map(row=>projectRememberedStudentFixture(row,ownIds)).filter(item=>item!==null),
      });
      }catch(error){
        if(classroom)return offlineDirectory();
        throw error;
      }
    }
    if(data.kind==='create'&&Object.hasOwn(data,'accessKey'))return send(res,410,{error:'Eski yönetim anahtarlı sistem kapatıldı. Ana sayfadan öğrenci odası aç.'});
    if(data.kind==='create'){
      if(typeof data.game!=='string'||!isBoardGame(data.game)||typeof data.players!=='number')return send(res,400,{error:'Oyun veya oda kapasitesi geçersiz.'});
      const game=data.game, capacity=data.players;
      const label=data.mode==='teacher'?undefined:parseStudentLabel(data.name,data.classroom);
      const factory=()=>label?createStudentRoom(game,capacity,Date.now(),label):createTeacherRoom(game,capacity,Date.now(),data.title);
      let created=factory();
      await schema();
      if(!await canUseRoomAction(req,'create'))return send(res,429,{error:'Bu ağdan çok fazla oda açıldı. Açık bir odaya katıl veya daha sonra dene.'});
      // Keep the cap atomic across instances. Room data contain only random codes and game state.
      for(let attempt=0;attempt<4;attempt++){
      const inserted=await db.transaction([
        db`SELECT pg_advisory_xact_lock(20261210)`,
        db`DELETE FROM oyun_kulubu_rooms_v2 WHERE expires_at <= now()`,
        db`DELETE FROM oyun_kulubu_room_limits_v2 WHERE expires_at <= now()`,
        db`INSERT INTO oyun_kulubu_rooms_v2 (id,invitation,state,expires_at)
          SELECT ${created.state.id},${inviteHash(created.state.studentRoom!.inviteCode)},${JSON.stringify(created.state)}::jsonb,${new Date(created.state.expiresAt).toISOString()}::timestamptz
          WHERE (SELECT count(*) FROM oyun_kulubu_rooms_v2 WHERE expires_at>now() AND state->>'status' IN ('waiting','active')) < 48
          ON CONFLICT (invitation) DO NOTHING RETURNING id`,
      ]);
        if(inserted[3].length)return send(res,201,{view:projectLive(created.state,created.token),token:created.token});
        created=factory();
      }
      return send(res,429,{error:'Şu anda yeni oda açılamıyor. Açık bir odaya katıl veya biraz sonra dene.'});
    }
    if(data.kind==='join-room'){
      if(typeof data.code!=='string'||data.code.length>12)return send(res,400,{error:'4 haneli davet kodunu gir.'});
      const code=data.code.replace(/[ -]/gu,'').toUpperCase();
      if(!/^\d{4}$/u.test(code))return send(res,400,{error:'4 haneli davet kodunu gir.'});
      const label=parseStudentLabel(data.name,data.classroom);
      await schema();
      if(!await canUseRoomAction(req,'join'))return send(res,429,{error:'Çok fazla katılma denemesi oldu. Biraz bekleyip tekrar dene.'});
      for(let attempt=0;attempt<5;attempt++){
        const [result]=await db`SELECT state,revision FROM oyun_kulubu_rooms_v2 WHERE invitation=${inviteHash(code)} AND expires_at>now()` as Row[];
        if(!result)return send(res,404,{error:'Bu davet koduyla açık oda bulunamadı.'});
        const joined=joinStudentRoom(result.state,Date.now(),label);
        const rows=await db`UPDATE oyun_kulubu_rooms_v2 SET state=${JSON.stringify(joined.state)}::jsonb,revision=revision+1
          WHERE id=${result.state.id} AND revision=${result.revision} AND expires_at>now() RETURNING revision`;
        if(rows.length)return send(res,200,{view:projectLive(joined.state,joined.token),token:joined.token});
      }
      return send(res,409,{error:'Oda güncellendi. Tekrar katılmayı dene.'});
    }
    if(typeof data.id!=='string'||!tournamentId.test(data.id))return send(res,400,{error:'Turnuva bağlantısı geçersiz.'});
    if(data.token!==undefined && (typeof data.token!=='string'||!capability.test(data.token)))return send(res,403,{error:'Bu bağlantının yetkisi geçersiz.'});
    const token=typeof data.token==='string'?data.token:undefined;
    await schema();
    if(data.kind==='delete-teacher-room'){
      if(data.confirm!==true)return send(res,400,{error:'Kalıcı silmeyi onayla.'});
      const deleted=await db`DELETE FROM oyun_kulubu_rooms_v2
        WHERE id=${data.id} AND state->'studentRoom'->'teacher'='true'::jsonb RETURNING id`;
      if(!deleted.length)return send(res,404,{error:'Silinebilir okul turnuvası bulunamadı.'});
      return send(res,200,{deleted:true});
    }
    if(data.kind==='archive-match'){
      if(!token&&!managing)return send(res,403,{error:'Maç notasyonu için oyuncu veya öğretmen bağlantısı gerekli.'});
      if(typeof data.matchId!=='string'||!/^r[0-9]{1,2}m[0-9]{1,2}$/.test(data.matchId))
        return send(res,400,{error:'Maç bağlantısı geçersiz.'});
      const [result]=await db`SELECT state FROM oyun_kulubu_rooms_v2 WHERE id=${data.id} AND expires_at>now()` as Row[];
      if(!result)return send(res,404,{error:'Turnuva bulunamadı veya bağlantının süresi doldu.'});
      if(requiresTeacherSession(result.state,token)&&!teacher)return teacherRequired();
      return send(res,200,projectChessArchive(result.state,data.matchId,token,managing));
    }
    if(data.kind==='read'){
      const [result]=await db`SELECT state FROM oyun_kulubu_rooms_v2 WHERE id=${data.id} AND expires_at>now()` as Row[];
      if(result&&requiresTeacherSession(result.state,token)&&!teacher)return teacherRequired();
      return result ? send(res,200,{view:projectLive(result.state,token,managing)}) : send(res,404,{error:'Turnuva bulunamadı veya bağlantının süresi doldu.'});
    }
    if(typeof data.kind!=='string'||!operations.has(data.kind)||(!token&&!managing))return send(res,403,{error:'Bu işlem için oyuncu veya düzenleyici bağlantısı gerekli.'});
    if(data.kind==='move' && (typeof data.matchId!=='string'||!/^r[0-9]{1,2}m[0-9]{1,2}$/.test(data.matchId)||!Number.isSafeInteger(data.revision)||
      (typeof data.move!=='number'&&typeof data.move!=='string')||(typeof data.move==='string'&&data.move.length>24)))return send(res,400,{error:'Hamle bilgisi geçersiz.'});
    for(let attempt=0;attempt<3;attempt++){
      const [result]=await db`SELECT state, revision FROM oyun_kulubu_rooms_v2 WHERE id=${data.id} AND expires_at>now()` as Row[];
      if(!result)return send(res,404,{error:'Turnuva bulunamadı veya bağlantının süresi doldu.'});
      if(requiresTeacherSession(result.state,token)&&!teacher)return teacherRequired();
      const next=mutateLive(result.state,{
        kind:data.kind as LiveMutation['kind'], token, member:data.member as string|undefined,
        matchId:data.matchId as string|undefined, revision:data.revision as number|undefined, move:data.move as Action|undefined,
        title:data.title, game:data.game, capacity:data.capacity, name:data.name, classroom:data.classroom,
        winner:data.winner, expectedDecision:data.expectedDecision, expectedStatus:data.expectedStatus,
      },managing);
      if(next===result.state)return send(res,200,{view:projectLive(next,token,managing)});
      const changed=await db`UPDATE oyun_kulubu_rooms_v2 SET state=${JSON.stringify(next)}::jsonb, revision=revision+1 WHERE id=${data.id} AND revision=${result.revision} AND expires_at>now() RETURNING revision`;
      if(changed.length)return send(res,200,{view:projectLive(next,token,managing)});
    }
    return send(res,409,{error:'Turnuva değişti. Güncel durumu görüp tekrar dene.'});
  } catch(error) {
    if(error instanceof LiveError)return send(res,error.status,{error:error.message});
    // Do not include provider errors, connection strings, body fields or seat tokens in logs.
    console.warn('Live tournament request could not reach its storage.');
    return send(res,503,{error:'Canlı turnuva hizmeti şu anda yanıt vermiyor.'});
  }
}

export default function handler(req:Request,res:ServerResponse){
  return handleLiveTournament(req,res);
}
