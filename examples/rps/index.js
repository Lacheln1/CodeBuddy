#!/usr/bin/env node
// 사용법: node index.js <가위|바위|보>
import { pickComputerChoice, judge } from "./game.js";

const LABELS = { win: "이겼습니다!", lose: "졌습니다.", draw: "비겼습니다." };

const player = process.argv[2];
const computer = pickComputerChoice();

console.log(`나: ${player} / 컴퓨터: ${computer}`);
console.log(LABELS[judge(player, computer)]);
