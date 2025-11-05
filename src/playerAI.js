class AIPlayer {
	// static centerPuyo;
	// static movablePuyo;
	// static puyoStatus;
	// static centerPuyoElement;
	// static movablePuyoElement;
	// static groundFrame;
	// static keyStatus;
	// static actionStartFrame;
	// static moveSource;
	// static moveDestination;
	// static rotateBeforeLeft;
	// static rotateAfterLeft;
	// static rotateFromRotation;

	// ★ AIの目標地点を保存する変数を追加
	static aiTargetX = 2; // 目標のX座標
	static aiTargetRotation = 90; // 目標の回転 (0, 90, 180, 270)

	/**
	 * AIの初期化
	 * (キー入力のリスナーはすべて削除)
	 */
	static initialize() {
		// AIはキー入力を使わないので、中身は空でOK
	}

	//ぷよ設置確認
	static createNewPuyo() {
		// ぷよぷよが置けるかどうか、1番上の段の左から3つ目を確認する
		if (AIStage.board[0][2]) {
			// 空白でない場合は新しいぷよを置けない
			return false;
		}
		// 新しいぷよの色を決める
		const puyoColors = Math.max(1, Math.min(5, Config.puyoColors));
		this.centerPuyo = Math.floor(Math.random() * puyoColors) + 1;
		this.movablePuyo = Math.floor(Math.random() * puyoColors) + 1;
		// 新しいぷよ画像を作成する
		this.centerPuyoElement = AIPuyoImage.getPuyo(this.centerPuyo);
		this.movablePuyoElement = AIPuyoImage.getPuyo(this.movablePuyo);
		AIStage.stageElement.appendChild(this.centerPuyoElement);
		AIStage.stageElement.appendChild(this.movablePuyoElement);

		// ぷよの初期配置を定める
		this.puyoStatus = {
			x: 2, // 中心ぷよの位置: 左から2列目
			y: -1, // 画面上部ギリギリから出てくる
			left: 2 * Config.puyoImgWidth,
			top: -1 * Config.puyoImgHeight,
			dx: 0, // 動くぷよの相対位置: 動くぷよは上方向にある
			dy: -1,
			rotation: 90, // 動くぷよの角度は90度（上向き）
		};
		// 接地時間はゼロ
		this.groundFrame = 0;
		// ぷよを描画
		this.setPuyoPosition();
		return true;
	}
	static setPuyoPosition() {
		if (!this.centerPuyoElement) return; // fix 実行後などで null の場合
		this.centerPuyoElement.style.left = this.puyoStatus.left + "px";
		this.centerPuyoElement.style.top = this.puyoStatus.top + "px";
		const x =
			this.puyoStatus.left +
			Math.cos((this.puyoStatus.rotation * Math.PI) / 180) *
				Config.puyoImgWidth;
		const y =
			this.puyoStatus.top -
			Math.sin((this.puyoStatus.rotation * Math.PI) / 180) *
				Config.puyoImgHeight;
		this.movablePuyoElement.style.left = x + "px";
		this.movablePuyoElement.style.top = y + "px";
	}
	static falling(isDownPressed) {
		// 現状の場所の下にブロックがあるかどうか確認する
		let isBlocked = false;
		let x = this.puyoStatus.x;
		let y = this.puyoStatus.y;
		let dx = this.puyoStatus.dx;
		let dy = this.puyoStatus.dy;
		if (
			y + 1 >= Config.stageRows ||
			(y + 1 >= 0 && AIStage.board[y + 1][x]) || // ★ y+1 >= 0 のチェック追加
			(y + dy + 1 >= 0 &&
				(y + dy + 1 >= Config.stageRows || AIStage.board[y + dy + 1][x + dx]))
		) {
			isBlocked = true;
		}
		if (!isBlocked) {
			// 下にブロックがないなら自由落下してよい。プレイヤー操作中の自由落下処理をする
			this.puyoStatus.top += Config.playerFallingSpeed;
			if (isDownPressed) {
				// 下キーが押されているならもっと加速する
				this.puyoStatus.top += Config.playerDownSpeed;
			}
			if (Math.floor(this.puyoStatus.top / Config.puyoImgHeight) != y) {
				// ブロックの境を超えたので、再チェックする
				// 下キーが押されていたら、得点を加算する
				if (isDownPressed) {
					AIScore.addScore(1); // ★★★ Score -> AIScore に修正 ★★★
				}
				y += 1;

				this.puyoStatus.y = y;
				if (
					y + 1 >= Config.stageRows ||
					(y + 1 >= 0 && AIStage.board[y + 1][x]) || // ★ y+1 >= 0 のチェック追加
					(y + dy + 1 >= 0 &&
						(y + dy + 1 >= Config.stageRows ||
							AIStage.board[y + dy + 1][x + dx]))
				) {
					isBlocked = true;
				}
				if (!isBlocked) {
					// 境を超えたが特に問題はなかった。次回も自由落下を続ける
					this.groundFrame = 0;
					return;
				} else {
					// 境を超えたらブロックにぶつかった。位置を調節して、接地を開始する
					this.puyoStatus.top = y * Config.puyoImgHeight;
					this.groundFrame = 1;
					return;
				}
			} else {
				// 自由落下で特に問題がなかった。次回も自由落下を続ける
				this.groundFrame = 0;
				return;
			}
		}
		if (this.groundFrame == 0) {
			// 初接地である。接地を開始する
			this.groundFrame = 1;
			return;
		} else {
			this.groundFrame++;
			if (this.groundFrame > Config.playerGroundFrame) {
				return true;
			}
		}
	}

	// ★★★ ここから AI の「思考」と「操作」 ★★★

	/**
	 * AIの「思考」
	 * すべての可能な手をシミュレートし、最善手を選ぶ
	 */
	static think() {
		let bestScore = -Infinity;
		let bestMove = { x: 2, rotation: 90 }; // デフォルトは真ん中

		const puyo1 = this.centerPuyo;
		const puyo2 = this.movablePuyo;

		// すべての回転パターン (0, 90, 180, 270)
		const rotations = [0, 90, 180, 270];

		for (const rot of rotations) {
			// すべての列 (0〜5)
			for (let x = 0; x < Config.stageCols; x++) {
				// 1. その手でぷよを置けるかシミュレート
				const { board: tempBoard, success } = this.simulateDrop(
					AIStage.board,
					x,
					rot,
					puyo1,
					puyo2
				);
				if (!success) {
					continue; // 置けない手はスキップ
				}

				// 2. 置いた後の盤面で、連鎖をシミュレート
				const { totalScore, chainCount } = this.simulateChain(tempBoard);

				// 3. 盤面の「形」を評価 (穴、高さなど)
				const boardStateScore = this.evaluateBoardState(tempBoard, chainCount);

				const finalScore = totalScore + boardStateScore;

				if (finalScore > bestScore) {
					bestScore = finalScore;
					bestMove = { x: x, rotation: rot };
				}
			}
		}

		// 最善手を保存
		this.aiTargetX = bestMove.x;
		this.aiTargetRotation = bestMove.rotation;
	}

	/**
	 * AIの「操作」
	 * think() で決めた aiTargetX と aiTargetRotation に向かってぷよを動かす
	 */
	static playing(frame) {
		// 1. 自由落下
		// ★ 目標のX座標と「回転」が合ったら高速落下
		let isDownPressed =
			this.puyoStatus.x === this.aiTargetX &&
			this.puyoStatus.rotation === this.aiTargetRotation;
		if (this.falling(isDownPressed)) {
			this.setPuyoPosition();
			return "fix";
		}
		this.setPuyoPosition();

		// 2. 回転操作
		if (this.puyoStatus.rotation !== this.aiTargetRotation) {
			// ★ 目標の回転になるまで回す
			const x = this.puyoStatus.x;
			const y = this.puyoStatus.y;
			const rotation = this.puyoStatus.rotation;
			let canRotate = true;
			let cx = 0;
			let cy = 0;

			// (回転チェック - AIStage.board を参照)
			if (rotation === 0) {
				// 右 -> 上
				// 100% 回せる
			} else if (rotation === 90) {
				// 上 -> 左
				if (
					y + 1 >= 0 &&
					(x - 1 < 0 || (AIStage.board[y + 1] && AIStage.board[y + 1][x - 1]))
				) {
					cx = 1; // 右にずれる
				}
				if (
					cx === 1 &&
					y + 1 >= 0 &&
					(x + 1 >= Config.stageCols ||
						(AIStage.board[y + 1] && AIStage.board[y + 1][x + 1]))
				) {
					canRotate = false; // 右にも壁があって回れない
				}
			} else if (rotation === 180) {
				// 左 -> 下
				if (
					y + 2 >= Config.stageRows ||
					(y + 2 >= 0 && AIStage.board[y + 2] && AIStage.board[y + 2][x])
				) {
					cy = -1; // 上に引き上げ
				}
				if (
					y + 2 >= Config.stageRows ||
					(y + 2 >= 0 &&
						(x - 1 < 0 ||
							(AIStage.board[y + 2] && AIStage.board[y + 2][x - 1])))
				) {
					cy = -1; // 上に引き上げ
				}
			} else if (rotation === 270) {
				// 下 -> 右
				if (
					y + 1 >= 0 &&
					(x + 1 >= Config.stageCols ||
						(AIStage.board[y + 1] && AIStage.board[y + 1][x + 1]))
				) {
					cx = -1; // 左にずれる
				}
				if (
					cx === -1 &&
					y + 1 >= 0 &&
					(x - 1 < 0 || (AIStage.board[y + 1] && AIStage.board[y + 1][x - 1]))
				) {
					canRotate = false;
				}
			}

			if (canRotate) {
				if (cy === -1) {
					// 上に引き上げる場合
					if (this.groundFrame > 0) {
						this.puyoStatus.y -= 1;
						this.groundFrame = 0;
					}
					this.puyoStatus.top = this.puyoStatus.y * Config.puyoImgHeight;
				}
				this.actionStartFrame = frame;
				this.rotateBeforeLeft = x * Config.puyoImgHeight;
				this.rotateAfterLeft = (x + cx) * Config.puyoImgHeight;
				this.rotateFromRotation = this.puyoStatus.rotation;
				this.puyoStatus.x += cx;
				const distRotation = (this.puyoStatus.rotation + 90) % 360;
				const dCombi = [
					[1, 0],
					[0, -1],
					[-1, 0],
					[0, 1],
				][distRotation / 90];
				this.puyoStatus.dx = dCombi[0];
				this.puyoStatus.dy = dCombi[1];
				return "rotating";
			}
		}

		// 3. 横移動操作
		const currentX = this.puyoStatus.x;
		if (currentX < this.aiTargetX) {
			// 右に移動
			if (this.canMoveTo(1)) {
				this.actionStartFrame = frame;
				this.moveSource = this.puyoStatus.x * Config.puyoImgWidth;
				this.moveDestination = (this.puyoStatus.x + 1) * Config.puyoImgWidth;
				this.puyoStatus.x += 1;
				return "moving";
			}
		} else if (currentX > this.aiTargetX) {
			// 左に移動
			if (this.canMoveTo(-1)) {
				this.actionStartFrame = frame;
				this.moveSource = this.puyoStatus.x * Config.puyoImgWidth;
				this.moveDestination = (this.puyoStatus.x - 1) * Config.puyoImgWidth;
				this.puyoStatus.x -= 1;
				return "moving";
			}
		}

		// 4. 目標地点 (Xと回転) に到達した
		return "playing";
	}

	/**
	 * 横移動できるかチェックするヘルパー関数
	 */
	static canMoveTo(cx) {
		const x = this.puyoStatus.x;
		const y = this.puyoStatus.y;
		const mx = x + this.puyoStatus.dx;
		const my = y + this.puyoStatus.dy;

		if (
			y >= 0 &&
			(x + cx < 0 ||
				x + cx >= Config.stageCols ||
				(AIStage.board[y] && AIStage.board[y][x + cx]))
		) {
			return false;
		}
		if (
			my >= 0 &&
			(mx + cx < 0 ||
				mx + cx >= Config.stageCols ||
				(AIStage.board[my] && AIStage.board[my][mx + cx]))
		) {
			return false;
		}
		return true;
	}

	static moving(frame) {
		// 移動中も自然落下はさせる
		this.falling(false); // ★ AIは移動中に高速落下はしない
		const ratio = Math.min(
			1,
			(frame - this.actionStartFrame) / Config.playerMoveFrame
		);
		this.puyoStatus.left =
			ratio * (this.moveDestination - this.moveSource) + this.moveSource;
		this.setPuyoPosition();
		if (ratio === 1) {
			return false;
		}
		return true;
	}
	static rotating(frame) {
		// 回転中も自然落下はさせる
		this.falling(false); // ★ AIは回転中に高速落下はしない
		const ratio = Math.min(
			1,
			(frame - this.actionStartFrame) / Config.playerRotateFrame
		);
		this.puyoStatus.left =
			(this.rotateAfterLeft - this.rotateBeforeLeft) * ratio +
			this.rotateBeforeLeft;
		this.puyoStatus.rotation = this.rotateFromRotation + ratio * 90;
		this.setPuyoPosition();
		if (ratio === 1) {
			this.puyoStatus.rotation = (this.rotateFromRotation + 90) % 360;
			return false;
		}
		return true;
	}
	static fix() {
		// 現在のぷよをステージ上に配置する
		const x = this.puyoStatus.x;
		const y = this.puyoStatus.y;
		const dx = this.puyoStatus.dx;
		const dy = this.puyoStatus.dy;
		if (y >= 0) {
			// 画面外のぷよは消してしまう
			AIStage.setPuyo(x, y, this.centerPuyo);
			AIStage.puyoCount++;
		}
		if (y + dy >= 0) {
			// 画面外のぷよは消してしまう
			AIStage.setPuyo(x + dx, y + dy, this.movablePuyo);
			AIStage.puyoCount++;
		}
		// 操作用に作成したぷよ画像を消す
		if (this.centerPuyoElement) {
			// ★ null チェック追加
			AIStage.stageElement.removeChild(this.centerPuyoElement);
			AIStage.stageElement.removeChild(this.movablePuyoElement);
		}
		this.centerPuyoElement = null;
		this.movablePuyoElement = null;
	}
	static batankyu() {
		// AIはゲームオーバー時に何もしない (キー入力も不要)
	}

	// ★★★ ここから下は、AIの思考シミュレーション用のヘルパー関数 ★★★

	/**
	 * シミュレーション用のスコア計算テーブル
	 * (AIScore.js からコピー)
	 */
	static pieceBonus = [0, 0, 0, 0, 2, 3, 4, 5, 6, 7, 10, 10];
	static rensaBonus = [
		0, 8, 16, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448,
		480, 512, 544, 576, 608, 640, 672,
	];
	static colorBonus = [0, 0, 3, 6, 12, 24];

	/**
	 * シミュレーション用のスコア計算
	 * (AIScore.calculateScore をコピー＆修正)
	 */
	static calculateSimScore(rensa, piece, color) {
		rensa = Math.min(rensa, this.rensaBonus.length - 1);
		piece = Math.min(piece, this.pieceBonus.length - 1);
		color = Math.min(color, this.colorBonus.length - 1);
		let scale =
			this.rensaBonus[rensa] + this.pieceBonus[piece] + this.colorBonus[color];
		if (scale === 0) {
			scale = 1;
		}
		return scale * piece * 10;
	}

	/**
	 * (シミュレーション用) ぷよを board 配列に落とす
	 */
	static simulateDrop(board, x, rot, puyo1, puyo2) {
		let tempBoard = board.map((row) =>
			row.map((cell) => (cell ? { ...cell } : null))
		); // 配列をディープコピー

		const dCombi = [
			[1, 0],
			[0, -1],
			[-1, 0],
			[0, 1],
		][rot / 90];
		const dx = dCombi[0];
		const dy = dCombi[1];
		const x2 = x + dx;

		// 1. ぷよを置けるかチェック
		if (x < 0 || x >= Config.stageCols || x2 < 0 || x2 >= Config.stageCols) {
			return { board: tempBoard, success: false }; // 盤面外
		}

		// 2. ぷよの着地点 (y) を探す
		let y = 0;
		let y2 = 0;
		while (y < Config.stageRows && (!tempBoard[y] || !tempBoard[y][x])) {
			y++;
		}
		while (y2 < Config.stageRows && (!tempBoard[y2] || !tempBoard[y2][x2])) {
			y2++;
		}
		y--;
		y2--;

		// 3. 2個のぷよの着地点を調整
		if (dy === -1) {
			// 縦 (puyo2 が上)
			y2 = y - 1;
		} else if (dy === 1) {
			// 縦 (puyo2 が下)
			y = y2 - 1;
		} else {
			// 横
			if (y < y2) y = y2;
			if (y2 < y) y2 = y;
		}

		// 4. 着地点に置けるか最終チェック
		if (y < 0 || y2 < 0) {
			return { board: tempBoard, success: false }; // 画面上にはみ出る (ゲームオーバー)
		}

		// 5. ぷよを board に置く
		tempBoard[y][x] = { puyo: puyo1 }; // (element はシミュレーションに不要)
		tempBoard[y2][x2] = { puyo: puyo2 };

		return { board: tempBoard, success: true };
	}

	/**
	 * (シミュレーション用) 連鎖とスコアを計算する
	 */
	static simulateChain(board) {
		let tempBoard = board.map((row) =>
			row.map((cell) => (cell ? { ...cell } : null))
		);
		let totalScore = 0;
		let chainCount = 0;

		while (true) {
			// (1) 落下シミュレーション
			tempBoard = this.simulateFall(tempBoard);

			// (2) 消去シミュレーション
			const { newBoard, eraseInfo } = this.simulateErase(tempBoard);

			if (eraseInfo.piece === 0) {
				break; // 何も消えなかったら連鎖終了
			}

			chainCount++;

			// (3) スコア計算
			const score = this.calculateSimScore(
				chainCount,
				eraseInfo.piece,
				eraseInfo.color
			);
			totalScore += score;

			tempBoard = newBoard;
		}

		return { totalScore, chainCount };
	}

	/**
	 * (シミュレーション用) 盤面の落下処理
	 */
	static simulateFall(board) {
		let tempBoard = board.map((row) =>
			row.map((cell) => (cell ? { ...cell } : null))
		);
		for (let y = Config.stageRows - 2; y >= 0; y--) {
			for (let x = 0; x < Config.stageCols; x++) {
				if (!tempBoard[y] || !tempBoard[y][x]) continue;
				if (!tempBoard[y + 1] || !tempBoard[y + 1][x]) {
					let cell = tempBoard[y][x];
					tempBoard[y][x] = null;
					let dst = y;
					while (
						dst + 1 < Config.stageRows &&
						(!tempBoard[dst + 1] || tempBoard[dst + 1][x] == null)
					) {
						dst++;
					}
					if (!tempBoard[dst]) tempBoard[dst] = [];
					tempBoard[dst][x] = cell;
				}
			}
		}
		return tempBoard;
	}

	/**
	 * (シミュレーション用) 盤面の消去処理
	 */
	static simulateErase(board) {
		let tempBoard = board.map((row) =>
			row.map((cell) => (cell ? { ...cell } : null))
		);
		let erasingPuyoInfoList = [];
		const erasedPuyoColor = {};

		const checkSequentialPuyo = (x, y, puyo, sequenceList) => {
			if (x < 0 || y < 0 || x >= Config.stageCols || y >= Config.stageRows)
				return;
			const cell = tempBoard[y] && tempBoard[y][x] ? tempBoard[y][x] : null;
			if (!cell || cell.puyo !== puyo) return;

			sequenceList.push({ x: x, y: y, cell: cell });
			tempBoard[y][x] = null; // ★ 探索済みとして一時的に消す

			const direction = [
				[0, 1],
				[1, 0],
				[0, -1],
				[-1, 0],
			];
			for (let i = 0; i < direction.length; i++) {
				checkSequentialPuyo(
					x + direction[i][0],
					y + direction[i][1],
					puyo,
					sequenceList
				);
			}
		};

		const existingPuyoInfoList = [];
		for (let y = 0; y < Config.stageRows; y++) {
			for (let x = 0; x < Config.stageCols; x++) {
				const puyoColor =
					tempBoard[y] && tempBoard[y][x] ? tempBoard[y][x].puyo : null;
				if (puyoColor < 1 || puyoColor > 5) continue;

				let sequencePuyoInfoList = [];
				checkSequentialPuyo(x, y, puyoColor, sequencePuyoInfoList);

				if (sequencePuyoInfoList.length >= Config.erasePuyoCount) {
					erasingPuyoInfoList.push(...sequencePuyoInfoList);
					erasedPuyoColor[puyoColor] = true;
				} else {
					existingPuyoInfoList.push(...sequencePuyoInfoList);
				}
			}
		}

		// 消さなかったぷよを盤面に戻す
		for (const info of existingPuyoInfoList) {
			tempBoard[info.y][info.x] = info.cell;
		}

		// おじゃまぷよの誘爆処理
		const ojamaToErase = [];
		const direction = [
			[0, 1],
			[1, 0],
			[0, -1],
			[-1, 0],
		];
		for (const info of erasingPuyoInfoList) {
			for (let i = 0; i < direction.length; i++) {
				const dx = info.x + direction[i][0];
				const dy = info.y + direction[i][1];
				if (
					dx < 0 ||
					dy < 0 ||
					dx >= Config.stageCols ||
					dy >= Config.stageRows
				)
					continue;
				const cell =
					tempBoard[dy] && tempBoard[dy][dx] ? tempBoard[dy][dx] : null;
				if (cell && cell.puyo === 6) {
					ojamaToErase.push({ x: dx, y: dy, cell: cell });
					tempBoard[dy][dx] = null;
				}
			}
		}

		return {
			newBoard: tempBoard,
			eraseInfo: {
				piece: erasingPuyoInfoList.length + ojamaToErase.length,
				color: Object.keys(erasedPuyoColor).length,
			},
		};
	}

	/**
	 * (シミュレーション用) 盤面の「形」を評価する
	 * (穴、高さ、連結などを評価)
	 */
	static evaluateBoardState(board, chainCount) {
		let score = 0;

		// 1. 連鎖が発生した場合は、それだけで高得点
		if (chainCount > 0) {
			score += 10000 * chainCount; // 連鎖は最優先
		}

		// 2. 穴（上にぷよがあるのに下が空）を罰する
		let holeCount = 0;
		for (let x = 0; x < Config.stageCols; x++) {
			let foundPuyo = false;
			for (let y = 0; y < Config.stageRows; y++) {
				if (board[y] && board[y][x]) {
					foundPuyo = true;
				} else if (foundPuyo) {
					holeCount++; // ぷよの下に穴があった
				}
			}
		}
		score -= holeCount * 500; // 穴は非常に悪い

		// 3. 高さを罰する
		let maxHeight = 0;
		for (let y = 0; y < Config.stageRows; y++) {
			let rowHasPuyo = false;
			for (let x = 0; x < Config.stageCols; x++) {
				if (board[y] && board[y][x]) {
					rowHasPuyo = true;
					break;
				}
			}
			if (rowHasPuyo) {
				maxHeight = Config.stageRows - y;
				break; // 一番上のぷよを見つけたら終了
			}
		}
		score -= maxHeight * 10; // 高く積むのはリスク

		// 4. 3連結を評価する (次の一手で消せるため)
		// (簡易版のため省略)

		return score;
	}
}
