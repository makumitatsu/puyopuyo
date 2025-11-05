class AIScore {
	// static fontTemplateList = [];
	// static fontLength;
	// static score = 0;
	static initialize() {
		this.fontTemplateList = [];
		let fontWidth = 0;
		for (let i = 0; i < 10; i++) {
			const fontImage = document.getElementById(`font${i}`);
			if (fontWidth === 0) {
				fontWidth = (fontImage.width / fontImage.height) * Config.fontHeight;
			}
			fontImage.height = Config.fontHeight;
			fontImage.width = fontWidth;
			this.fontTemplateList.push(fontImage);
		}
		this.fontLength = Math.floor(
			(Config.stageCols * Config.puyoImgWidth) / this.fontTemplateList[0].width
		);
		this.score = 0;
		this.showScore();
	}
	static showScore() {
		let score = this.score;
		const scoreElement = document.getElementById("score_ai");
		// まず最初に、scoreElement の中身を空っぽにする
		while (scoreElement.firstChild) {
			scoreElement.removeChild(scoreElement.firstChild);
		}
		// スコアを下の桁から埋めていく
		for (let i = 0; i < this.fontLength; i++) {
			// 10で割ったあまりを求めて、一番下の桁を取り出す
			const number = score % 10;
			// 一番うしろに追加するのではなく、一番前に追加することで、スコアの並びを数字と同じようにする
			scoreElement.insertBefore(
				this.fontTemplateList[number].cloneNode(true),
				scoreElement.firstChild
			);
			// 10 で割って次の桁の準備をしておく
			score = Math.floor(score / 10);
		}
	}
	static calculateScore(rensa, piece, color) {
		rensa = Math.min(rensa, AIScore.rensaBonus.length - 1);
		piece = Math.min(piece, AIScore.pieceBonus.length - 1);
		color = Math.min(color, AIScore.colorBonus.length - 1);
		// ★ score.js の場合は Score.rensaBonus を、
		// ★ AIScore.js の場合は AIScore.rensaBonus を使う
		let scale =
			Score.rensaBonus[rensa] + // (AI側では AIScore.rensaBonus)
			Score.pieceBonus[piece] + // (AI側では AIScore.pieceBonus)
			Score.colorBonus[color]; // (AI側では AIScore.colorBonus)
		if (scale === 0) {
			scale = 1;
		}

		// ★★★ スコアを計算して返す ★★★
		const calculatedScore = scale * piece * 10;
		this.addScore(calculatedScore); // 総合スコアには加算する
		return calculatedScore; // ★ 計算した点数を返す
	}
	static addScore(score) {
		this.score += score;
		this.showScore();
	}
}
AIScore.pieceBonus = [0, 0, 0, 0, 2, 3, 4, 5, 6, 7, 10, 10];
AIScore.rensaBonus = [
	0, 8, 16, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448,
	480, 512, 544, 576, 608, 640, 672,
];
AIScore.colorBonus = [0, 0, 3, 6, 12, 24];
