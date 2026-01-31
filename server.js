// server.js
import express from 'express';
import { Innertube } from 'youtubei.js/web';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

let innertube;

// Innertube初期化
async function initInnertube() {
  innertube = await Innertube.create({
    client: 'TV',
    // 必要に応じてcookiesやproxy設定
  });
}

// /api/dash/:videoId エンドポイント
app.get('/api/dash/:videoId', async (req, res) => {
  try {
    const { videoId } = req.params;
    
    if (!innertube) {
      await initInnertube();
    }

    // 動画情報取得
    const videoInfo = await innertube.getInfo(videoId);
    
    // DASHマニフェスト生成（プロキシURL適用）
    const manifest = await videoInfo.toDash(url => {
      // サーバー経由プロキシURLに変換
      return `${req.protocol}://${req.get('host')}/proxy?url=${encodeURIComponent(url)}`;
    });

    res.set({
      'Content-Type': 'application/dash+xml;charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    });
    
    res.send(manifest);
  } catch (error) {
    console.error('DASH生成エラー:', error);
    res.status(500).json({ error: 'DASHマニフェスト生成に失敗しました' });
  }
});

// プロキシエンドポイント（動画セグメント配信）
app.get('/proxy', async (req, res) => {
  try {
    const { url } = req.query;
    
    if (!url) {
      return res.status(400).json({ error: 'URLパラメータが必要です' });
    }

    const response = await fetch(decodeURIComponent(url));
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type');
    res.set({
      'Content-Type': contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    });
    
    res.send(await response.buffer());
  } catch (error) {
    console.error('プロキシエラー:', error);
    res.status(500).json({ error: 'プロキシリクエストに失敗しました' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`DASH API Server running on port ${PORT}`);
});
