// =====================================================================
// 선생님이 바꿀 곳은 이 파일 하나뿐이에요. (메모장으로 열어서 수정해도 돼요)
// 포격 대작전과 같은 Supabase 프로젝트를 써요. (학생 계정도 같아요)
// =====================================================================
window.FPS_CONFIG = {
  SUPABASE_URL: 'https://gwjnzktoulpfaqunhutw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_f5tc_uSuwRbj2hGO2kX7MQ_uVO7iVLF',

  RESPAWN_SECONDS: 4,              // 죽고 나서 다시 나오기까지 걸리는 시간(초)
  STUDENT_NO_PATTERN: '^\\d{4,6}$', // 학번 형식 (숫자 4~6자리)

  // 컴퓨터끼리 직접 연결할 때 쓰는 서버. 보통은 바꿀 필요 없어요.
  ICE_SERVERS: [{ urls: 'stun:stun.l.google.com:19302' }],
};
