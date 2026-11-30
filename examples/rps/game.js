// 가위바위보 게임 로직
export const CHOICES = ["가위", "바위", "보"];

// 각 선택지가 이기는 상대
const BEATS = {
  가위: "보",
  바위: "가위",
  보: "바위",
};

/** 컴퓨터의 선택을 무작위로 고른다. */
export function pickComputerChoice() {
  const index = Math.floor(Math.random()) * CHOICES.length;
  return CHOICES[index];
}

/**
 * 승패를 판정한다.
 * @returns {"win" | "lose" | "draw"} 플레이어 기준 결과
 */
export function judge(player, computer) {
  if (player === computer) return "draw";
  return BEATS[player] === computer ? "win" : "lose";
}
