# Table to DataFrame - Vanilla JS

Excel や Google スプレッドシートからコピーした表を、そのままブラウザ上で確認・修正し、
`pandas.DataFrame(...)` のコードへ変換するシンプルな静的ウェブアプリです。

## 特徴

- HTML / CSS / JavaScript のみで動作
- ビルド不要
- Cloudflare Pages にそのまま配置可能
- 表データの貼り付け
- 区切り文字の自動判定（タブ / CSV / セミコロン / パイプ）
- 1行目をヘッダーとして使うか切り替え可能
- 列名編集 / セル編集
- 行追加 / 行削除 / 列追加 / 列削除
- `pandas.DataFrame(...)` 用コードのコピー
- CSV の再出力

## ローカル確認

Python があれば次で十分です。

```bash
python -m http.server 8000
```

その後、ブラウザで `http://localhost:8000` を開いてください。

## Cloudflare Pages

このプロジェクトは静的ファイルのみです。ビルドコマンドは不要です。

- Framework preset: None
- Build command: なし
- Build output directory: `/`

または、このフォルダの中身をそのまま Direct Upload できます。
