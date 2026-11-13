// =====================================================================
// 선생님이 바꿀 곳은 이 파일 하나뿐이에요. (메모장으로 열어서 수정해도 돼요)
// =====================================================================
window.PG_CONFIG = {
  // Supabase 대시보드 > Project Settings > API 에서 복사해 넣으세요. 비워 두면 연습 모드만 돼요.
  SUPABASE_URL: 'https://gwjnzktoulpfaqunhutw.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_f5tc_uSuwRbj2hGO2kX7MQ_uVO7iVLF',

  // 게임 조정
  MAX_HP: 100,             // 체력. 60 정도로 낮추면 경기가 빨리 끝나요
  TURN_SECONDS: 30,        // 한 차례 제한 시간(초)
  FUEL: 70,                // 한 차례 이동 연료 (평지에서 움직이는 거리)
  MISSILE_SPEED: 2,        // 미사일이 날아가는 속도. 1 = 느리게, 3 = 빠르게 (궤적은 같음)

  // 학번 형식 (숫자 4~6자리). 학교에 맞게 바꿔도 돼요.
  STUDENT_NO_PATTERN: '^\\d{4,6}$',
};
