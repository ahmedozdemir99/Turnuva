// Keep the legacy Cloudflare workspace separate from the club deployments.
export const isVercelClub = import.meta.env?.MODE === 'vercel';
export const isAiStudioClub = import.meta.env?.MODE === 'aistudio';
export const isClubBuild = isVercelClub || isAiStudioClub;
export const supportsQuickOnlineRooms = !isVercelClub;
