# TerraClue

ストリートビューの風景を見て、その場所を地図で当てる、地元向けの場所当てゲームです。
出題地域は三重県の桑名市・朝日町・川越町・四日市市から選べて、ゲームのたびに、その市町の中からランダムに5か所が出題されます。

**遊ぶ**：<https://ta-tsu150.github.io/terraclue/>（PC・スマートフォン対応）

## 遊び方

1. ホームで出題地域を横にスクロールして選びます（最初は川越町）。地域ごとにテーマの色が変わります。
2. 「はじめる」を押すと、その市町のどこかのストリートビューが表示されます。見回したりズームしたりはできますが、その場から移動はできません。
3. 地図をタップして、ここだと思う場所にピンを置き、「回答する」を押します。
4. 正解との距離で得点が決まります（1ラウンド最大 5,000点、5ラウンドで 25,000点）。近いほど高得点です。採点の厳しさは地域の広さに合わせています。
5. 5ラウンド終わると、合計点に応じた称号が出ます。結果はコピーして共有できます。

## 特徴

- **地域ごとのテーマの色**：選んだ地域で、ボタン・ピン・背景の色合い・地図の境界線の色が変わります（桑名市は桑の実の紫、朝日町は朝日の金、川越町は川と伊勢湾の青、四日市市は夕焼けの橙）。
- **市町の中だけからランダムに出題**：市町の境界（OpenStreetMap）の中にランダムな候補を作り、近くに Google 公式の屋外ストリートビューがある地点だけを使います。出題地点の座標はコードに持っていません。
- **答えは市町の中だけ**：地図は市町の外をグレーにして、外をタップしてもピンを置けないようにしています。
- **その場から動けない**：移動の矢印、クリックで進む操作、キーボードでの前後移動を止めています。それでも別の場所に移ったら、そのラウンドの場所に戻します。
- **住所・道路名は出さない**：答えになる表示は切っています。Google のロゴ・著作権表示は規約どおり残しています。
- **演出**：初回の入室演出、画面の切り替え、ラウンドの読み込み、得点のカウントアップがあります。OS で「動きを減らす」設定にしている人には、動きを抑えます。

## 費用を出さないための仕組み

Google Maps Platform は使った分だけ課金されるので、費用が出ないように何重かで守っています。

| 守り | 内容 |
| --- | --- |
| 1ゲームの読み込みは2回だけ | 地図とパノラマは最初に1回ずつ作り、ラウンドが変わっても中身を差し替えるだけにします。テストで確認しています。 |
| Google 側の上限（クォータ） | 1日の読み込み数に上限を設定しています。超えた分は拒否され、課金されません。 |
| アプリ側の回数制限 | 1つのブラウザで遊べるのは1日20ゲームまでです。 |
| キーの制限 | API キーは、このサイトからしか使えず、Maps JavaScript API にしか使えないよう制限しています。 |
| キーがなければデモ版 | キーなしでビルドすると、Google に通信しないデモ版になります。Google のコードもバンドルに入りません。 |
| 予算アラート | 少額の予算を超えそうになったらメールで知らせます（通知だけで、止める役は上限が担います）。 |

## 技術構成

- Vue 3（`<script setup>`）、TypeScript、Vite
- Google Maps JavaScript API（Street View と地図）、`@googlemaps/js-api-loader`
- Vitest、happy-dom、Vue Test Utils、ESLint、vue-tsc
- GitHub Actions で lint・テスト・ビルドをして、GitHub Pages に公開

### 設計

- **地図サービスとの境目を1つにする**：ゲームの進行（`src/game/session.ts`）は `MapProvider`（`src/game/provider.ts`）だけに依存します。Google 版（`src/maps/googleProvider.ts`）、デモ版（`src/demo/demoProvider.ts`）、テスト用のフェイクを差し替えられます。Google の規約で Street View と Google 以外の地図は混ぜられないので、「全部 Google」か「全部 Google 以外」かを実装ごと切り替える形にしています。
- **出題地域を足せる**：地域ごとに、境界・候補の数・採点の尺度・テーマの色を1か所にまとめています（`src/regions/regions.ts`）。境界の大半が海の川越町は、地図に陸だけを映します。
- **地理の計算は自前**：距離、方位、点が境界の中にあるかの判定、境界の外を覆う図形などを `src/game/geo.ts` にまとめ、テストしています。

### ディレクトリ

```
src/
  App.vue            画面の切り替え（ホーム・ゲーム・結果・エラー）
  main.ts            Google 版かデモ版かを選んで起動
  components/        画面と演出の部品（地域を選ぶ欄を含む）
  composables/       ゲームの状態（useGame）、テーマの色、カウントアップ
  game/              ゲームの進行、採点、地理の計算、回数制限、ランダムな地点
  maps/              Google 版の MapProvider、読み込み、キー失敗の検知
  regions/           出題地域（4市町の境界と設定）
  demo/              デモ版の MapProvider と地点
  dev/               開発用ページ（クォータ・地点の確認）のスクリプト
```

## 開発

```sh
npm ci
npm run dev        # http://localhost:5173/terraclue/ （デモ版）
npm test           # テスト
npm run lint       # ESLint
npm run build      # 型チェックとビルド
```

### Google 版を手元で動かす

1. Google Cloud で、`http://localhost:5173/*` からだけ使えて、Maps JavaScript API だけに使える開発用の API キーを作ります。
2. `.env.example` を `.env.local` にコピーして、`VITE_GOOGLE_MAPS_API_KEY` にキーを入れます（`.env.local` は Git に入りません）。
3. `npm run dev` で開発サーバーを起動し、<http://localhost:5173/terraclue/?provider=google> を開きます。

開発サーバーでは、`?provider=google` を付けたときだけ Google 版になります。開くだけで読み込み数に入るので、うっかり読み込まないようにするためです。

### 本番へのデプロイ

`main` に push すると、GitHub Actions がビルドして GitHub Pages に公開します。API キーはリポジトリの Secrets `GOOGLE_MAPS_API_KEY` から渡します。Secrets がなければデモ版が公開されます。本番で `?provider=demo` を付けると、デモ版を見られます。

## データの出典

- ストリートビューと地図：© Google
- 市町の境界：© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors（[ODbL](https://opendatacommons.org/licenses/odbl/)）
