export function degreeOfSuccess(total,dc,natural){let degree=total>=dc+10?3:total>=dc?2:total<=dc-10?0:1;return Math.max(0,Math.min(3,degree+(natural===20?1:natural===1?-1:0)));}
