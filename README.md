# Incremental Shooting
今流行りのインクリメンタルゲームを超軽量のAIエージェントで作っちまおうっていうプロジェクトです。
bonsai-2.5を使い、OpenCodeを使って実装しています。

# 環境
多少のスペックは必要ですが、そこまで強力なGPUなどはいらなそうです。最近流行りのユニファイドメモリを使い、ある程度GPUの使えるメモリを用意すればオーケー。
OpenCode環境の構築は以下のスクラップを参照。
https://zenn.dev/niisan/scraps/923c883d1a364c

あとはdockerをインストールすれば動作確認までできます。

# 動作

起動
```
npm run dev
```

# テスト

ユニットテスト (src の純ロジック / ストア)
```
npm run test
```

E2E テスト (dist を build してから headless Chromium で実行。report013 等の検証項目を恒久化したもの)
```
npm run test:e2e
```