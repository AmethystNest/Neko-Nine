# Another Side 1面 見下ろし試作 引き継ぎメモ (2026-12-14)

## どこにあるか
- リポジトリ: AmethystNest/Neko-Nine
- ブランチ: `claude/another-side-room-proto`（PRなし、mainには未反映）
- 試作の場所: `proto/room1/`
- 本編（main）、プレビュー、公開ページは触っていない。れつさんが「反映する」と言うまで main・公開に入れない。

## 位置づけ
- 2D版 nekoNine 1面のリメイク。Another Side の 1面を、上から見下ろす 3D の部屋として作り直したもの。
- 物語の見せ方（物語画面、ステージカード、残機の猫アイコン、ミス時の一言、GAME OVER と RETRY の言葉）は 2D版と同じ作り・同じ文にしてある。
- 旧案の「紙の見た目」と「2ライン」はやめた。

## 動かし方
- リポジトリのルートでローカルサーバーを立て（例 `python3 -m http.server`）、`/proto/room1/index.html` を開く。`../../js/` を読むのでルートから配信すること。
- 試せるページ（claude.ai のアーティファクト、three は jsdelivr のフル版、効果音は合成音）: https://claude.ai/artifact/Ka7a7MJrEhu3qCC2yzX4yX
- 横向き前提。スマホ: 画面の左側でスティック移動、右側どこでもジャンプ（長押しで高く、離すと低く）。キーボード: 矢印/WASD で移動、Space/Z/J でジャンプ。Space/Z/J/Enter でタイトル開始と物語の送り。

## ファイル
- `index.html`: 2D版の index.html から HUD・物語・GAME OVER・トースト用のマークアップと CSS を移したもの＋簡略タイトル画面。読み込み順: three.min.js → audio.js → sprites.js → ink-stage1.js → props.js → present.js → room1.js（いずれも `../../js/` 以外は同じフォルダ）
- `present.js` (`window.NEKO_PRESENT`): 2D版 js/main.js から移した見せ方。DEATH/COUNT/RETRY/FALL_GAG の言葉、TRAP_QUOTES の robo/pit、PROLOGUE・STAGE1「はじまりの廊下」・STAGE2「雨の路地」の物語、showStory/skipStory、updateLifeUI、showQuote/hideQuote、showGameOver、toast、setHud。
- `room1.js`: ゲーム本体（約690行）。部屋の組み立て、当たり、仕掛け、猫、粒子、カメラ、入力。
- `props.js` (`window.NEKO_ROOM_PROPS`): 小物のテクスチャ。`tools/make_props.py` で生成。
- `tools/test/`: ヘッドレス検証スクリプト（README あり）。

## 技術メモ
- three.js は本編同梱のサブセット `js/vendor/three.min.js`（r162）。ライト・Group・ConeGeometry は無い。光は頂点色に焼き込み（`shade()`）。グループの代わりに空の `new T3.Mesh()` を使う。
- `Geo` ビルダーで quad/box を積み、`addGeo(g, mat, parent)`。uv が null の面を texMat（インクシート）に描くと (0,0) の暗い色になるので、単色は colMat（vertexColors）で描く。
- 1マス 40、46列×8行。主な定数（room1.js 冒頭）: SPEED 190, JUMP 470, GRAV 1500, COYOTE 0.09, GH 84（ファイルの壁は跳び越せない高さ）, RESPAWN_WAIT 1.05。
- 重さ（ヘッドレス測定）: 約24オブジェクト、約8.2k頂点、11ドローコール、テクスチャ1枚。ゲーム処理 0.01ms/フレーム、床の作り直し 1.6ms（ロボが床を削るたび）。実機では未計測。

## ステージの流れ（物語: 3晩帰らない飼い主の部屋から玄関へ）
1. 寝床と空の器、本棚。手前の列で仕事のファイルが床から立つ（近づくとせり上がる）。
2. 穴を卓上カレンダーのページがめくれて渡す（橋2つ、2.4秒止まって0.5秒で返る）。
3. 机の下で眠るお掃除ロボが起きて追ってくる（床を削る）。途中の道しるべ（チェックポイント）は x=820 付近。
4. 2つ目のファイル列、2つ目のカレンダー。
5. 玄関: 石の床、金属レール、傘立ての色とりどりの傘（猫が地面にいると下からせり上がる）、靴箱、たまった郵便。扉の先に雨の共用廊下。
6. 扉でクリア → 1.7秒後に STAGE 2「雨の路地」の物語 → タイトルへ。

## 確認済み（ヘッドレス、実機は未確認）
- bot.js: 通しでクリア 15.1秒、残機9。
- play2.js: 各わなで想定どおりにミスになる。
- feel.js: ジャンプ高さ 長押し約72／短く約41、振り返り約0.16秒、コヨーテ時間あり。
- flow.js: ミスで残機が即減り一言が出る、復帰で消える、残機0で GAME OVER（「STAGE 1 の道しるべから」）。

## 決まりごと
- 確認用の画像は会話に直接送る。Google ドライブへは指示があったときだけ。
- 見た目を変えるときは先に画像で見せる。
- ゲーム内の文に「、」「。」を使わない。更新のお知らせでネタバレしない。
- 既存の本編ステージの遊び方と当たり判定は変えない（この試作は対象外）。
- ファイルは ZIP にせずそのまま渡す。

## まだのこと
- れつさんが「もっと直す」を選び、遊んだ感想待ち。
- 実機（iPhone Safari 横向き）での手触りと重さの確認。
- 本編への入れ方（2D版1面と入れ替えるか、別モードか）は未決定。
- 2面以降は未着手（クリア後は STAGE 2 の物語だけ出てタイトルに戻る）。
- 音は本編の audio.js と `audio/se/` を使う。
