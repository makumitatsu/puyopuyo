// 起動されたときに呼ばれる関数を登録する
window.addEventListener("load", () => {
	// まずステージを整える
	initialize();
	// ★ 統合された loop() のみ呼び出す
	loop();
});

let mode; // ゲームの現在の状況
let frame; // ゲームの現在フレーム（1/60秒ごとに1追加される）
let combinationCount = 0; // 何連鎖かどうか

let mode_AI; // ゲームの現在の状況
let combinationCount_AI = 0; // 何連鎖かどうか

// ★★★ 予告おじゃまぷよの数を管理 ★★★
let pendingOjamaPlayer = 0; // プレイヤーが受けるおじゃま
let pendingOjamaAI = 0; // AIが受けるおじゃま

let currentPlayerChainScore = 0; // ★ プレイヤーの現在の連鎖スコア
let currentAiChainScore = 0; // ★ AIの現在の連鎖スコア
// ★★★ 連鎖数に応じたおじゃまぷよの数 ★★★
// (0連鎖, 1連鎖, 2連鎖, 3連鎖, 4連鎖, ...)//
// ★★★ 新しいおじゃま計算レート ★★★
const OJAMA_RATE = 70; // 70点で おじゃまぷよ 1個 (これが本家ぷよぷよのレート)

function initialize() {
	// --- プレイヤー側の準備 ---
	PuyoImage.initialize();
	Stage.initialize();
	Player.initialize();
	Score.initialize();
	mode = "start";

	// --- AI側の準備 ---
	AIPuyoImage.initialize();
	AIStage.initialize();
	AIPlayer.initialize();
	AIScore.initialize();
	mode_AI = "start";

	// フレームを初期化する
	frame = 0;
}
function loop() {
	// --- 1. プレイヤー側のゲーム進行 ---
	switch (mode) {
		case "start":
			mode = "checkFall";
			break;
		case "checkFall":
			if (Stage.checkFall()) {
				mode = "fall";
			} else {
				mode = "checkErase";
			}
			break;
		case "fall":
			if (!Stage.fall()) {
				mode = "checkErase";
			}
			break;
		case "checkErase":
			const eraseInfo = Stage.checkErase(frame);
			if (eraseInfo) {
				// ★ 連鎖が続いている
				mode = "erasing";
				combinationCount++;

				// ★★★ おじゃま計算：スコアを加算する ★★★
				const chainScore = Score.calculateScore(
					combinationCount,
					eraseInfo.piece,
					eraseInfo.color
				);
				currentPlayerChainScore += chainScore; // スコアを「ためる」
				// ★★★ ここまで ★★★

				Stage.hideZenkeshi();
			} else {
				// ★ 連鎖が終わった
				if (Stage.puyoCount === 0 && combinationCount > 0) {
					Stage.showZenkeshi();
					Score.addScore(3600);
					currentPlayerChainScore += 3600; // 全消しボーナスもスコアに加算
				}

				// ★★★ おじゃま計算：相殺ロジック ★★★
				if (currentPlayerChainScore > 0) {
					let ojamaToSend = Math.floor(currentPlayerChainScore / OJAMA_RATE);

					if (pendingOjamaPlayer > 0) {
						let remaining = pendingOjamaPlayer - ojamaToSend;
						if (remaining < 0) {
							pendingOjamaPlayer = 0;
							pendingOjamaAI += Math.abs(remaining);
						} else {
							pendingOjamaPlayer = remaining;
						}
					} else {
						pendingOjamaAI += ojamaToSend;
					}
				}
				// ★★★ ここまで ★★★

				combinationCount = 0;
				currentPlayerChainScore = 0; // スコアをリセット

				// ★★★ おじゃまぷよを降らせるか、新しいぷよを出すか ★★★
				if (pendingOjamaPlayer > 0) {
					let ojamaToDrop = Math.min(pendingOjamaPlayer, 30); // 一度に降る最大は30個
					Stage.dropOjama(ojamaToDrop);
					pendingOjamaPlayer -= ojamaToDrop; // 降らせた分を引く
					mode = "checkFall"; // おじゃまを降らせたので、落下チェックへ
				} else {
					mode = "newPuyo"; // おじゃまがないので、新しいぷよへ
				}
			}
			break;
		case "erasing":
			if (!Stage.erasing(frame)) {
				mode = "checkFall";
			}
			break;
		case "newPuyo":
			if (!Player.createNewPuyo()) {
				mode = "gameOver";
			} else {
				mode = "playing";
			}
			break;
		case "playing":
			const action = Player.playing(frame);
			mode = action;
			break;
		case "moving":
			if (!Player.moving(frame)) {
				mode = "playing";
			}
			break;
		case "rotating":
			if (!Player.rotating(frame)) {
				mode = "playing";
			}
			break;
		case "fix":
			Player.fix();
			mode = "checkFall";
			break;
		case "gameOver":
			PuyoImage.prepareBatankyu(frame);
			mode = "batankyu";
			break;
		case "batankyu":
			PuyoImage.batankyu(frame);
			Player.batankyu();
			break;
	}

	// --- 2. AI側のゲーム進行 ---
	switch (mode_AI) {
		case "start":
			mode_AI = "checkFall";
			break;
		case "checkFall":
			if (AIStage.checkFall()) {
				mode_AI = "fall";
			} else {
				mode_AI = "checkErase";
			}
			break;
		case "fall":
			if (!AIStage.fall()) {
				mode_AI = "checkErase";
			}
			break;
		case "checkErase":
			const eraseInfo = AIStage.checkErase(frame);
			if (eraseInfo) {
				// ★ AIの連鎖が続いている
				mode_AI = "erasing";
				combinationCount_AI++;

				// ★★★ AI側のおじゃま計算：スコアを加算する ★★★
				const chainScore = AIScore.calculateScore(
					combinationCount_AI,
					eraseInfo.piece,
					eraseInfo.color
				);
				currentAiChainScore += chainScore; // スコアを「ためる」
				// ★★★ ここまで ★★★

				AIStage.hideZenkeshi();
			} else {
				// ★ AIの連鎖が終わった
				if (AIStage.puyoCount === 0 && combinationCount_AI > 0) {
					AIStage.showZenkeshi();
					AIScore.addScore(3600);
					currentAiChainScore += 3600; // 全消しボーナス
				}

				// ★★★ AI側のおじゃま計算：相殺ロジック ★★★
				if (currentAiChainScore > 0) {
					let ojamaToSend = Math.floor(currentAiChainScore / OJAMA_RATE);

					if (pendingOjamaAI > 0) {
						let remaining = pendingOjamaAI - ojamaToSend;
						if (remaining < 0) {
							pendingOjamaAI = 0;
							pendingOjamaPlayer += Math.abs(remaining);
						} else {
							pendingOjamaAI = remaining;
						}
					} else {
						pendingOjamaPlayer += ojamaToSend;
					}
				}
				// ★★★ ここまで ★★★

				combinationCount_AI = 0;
				currentAiChainScore = 0; // スコアをリセット

				// ★★★ AI側のおじゃまぷよを降らせるか、新しいぷよを出すか ★★★
				if (pendingOjamaAI > 0) {
					let ojamaToDrop = Math.min(pendingOjamaAI, 30); // 一度に降る最大は30個
					AIStage.dropOjama(ojamaToDrop);
					pendingOjamaAI -= ojamaToDrop; // 降らせた分を引く
					mode_AI = "checkFall";
				} else {
					mode_AI = "newPuyo";
				}
			}
			break;
		case "erasing":
			if (!AIStage.erasing(frame)) {
				mode_AI = "checkFall";
			}
			break;
		case "newPuyo":
			if (!AIPlayer.createNewPuyo()) {
				mode_AI = "gameOver";
			} else {
				mode_AI = "thinking";
			}
			break;
		case "thinking":
			AIPlayer.think();
			mode_AI = "playing";
			break;
		case "playing":
			const action = AIPlayer.playing(frame);
			mode_AI = action;
			break;
		case "moving":
			if (!AIPlayer.moving(frame)) {
				mode_AI = "playing";
			}
			break;
		case "rotating":
			if (!AIPlayer.rotating(frame)) {
				mode_AI = "playing";
			}
			break;
		case "fix":
			AIPlayer.fix();
			mode_AI = "checkFall";
			break;
		case "gameOver":
			AIPuyoImage.prepareBatankyu(frame);
			mode_AI = "batankyu";
			break;
		case "batankyu":
			AIPuyoImage.batankyu(frame);
			AIPlayer.batankyu();
			break;
	}

	// --- 3. 共通の処理 ---
	frame++;
	requestAnimationFrame(loop);
}
