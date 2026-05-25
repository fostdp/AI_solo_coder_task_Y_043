const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const DATA_FILE = path.join(__dirname, 'game-data.json');

function readData() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('读取数据文件失败:', error);
    }
    return { games: [], gradientParams: {} };
}

function writeData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('写入数据文件失败:', error);
        return false;
    }
}

app.post('/api/games', (req, res) => {
    try {
        const gameData = req.body;
        gameData.id = Date.now();
        gameData.createdAt = new Date().toISOString();
        
        const data = readData();
        data.games.unshift(gameData);
        
        if (writeData(data)) {
            res.status(201).json({ 
                success: true, 
                message: '游戏数据保存成功',
                id: gameData.id
            });
        } else {
            res.status(500).json({ success: false, message: '保存失败' });
        }
    } catch (error) {
        console.error('保存游戏数据错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/games', (req, res) => {
    try {
        const data = readData();
        const limit = parseInt(req.query.limit) || 50;
        const games = data.games.slice(0, limit);
        
        res.json({
            success: true,
            total: data.games.length,
            games: games
        });
    } catch (error) {
        console.error('获取游戏数据错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/games/:id', (req, res) => {
    try {
        const data = readData();
        const game = data.games.find(g => g.id === parseInt(req.params.id));
        
        if (game) {
            res.json({ success: true, game });
        } else {
            res.status(404).json({ success: false, message: '游戏记录不存在' });
        }
    } catch (error) {
        console.error('获取游戏详情错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/stats', (req, res) => {
    try {
        const data = readData();
        const games = data.games;
        
        const totalGames = games.length;
        const successfulGames = games.filter(g => g.success).length;
        const successRate = totalGames > 0 ? (successfulGames / totalGames * 100).toFixed(1) : 0;
        
        const avgScore = games.length > 0 
            ? (games.reduce((sum, g) => sum + g.score, 0) / games.length).toFixed(1)
            : 0;
            
        const avgEfficiency = games.length > 0
            ? (games.reduce((sum, g) => sum + g.efficiency, 0) / games.length).toFixed(1)
            : 0;
        
        res.json({
            success: true,
            stats: {
                totalGames,
                successfulGames,
                successRate,
                avgScore,
                avgEfficiency
            }
        });
    } catch (error) {
        console.error('获取统计数据错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.post('/api/gradient-params', (req, res) => {
    try {
        const params = req.body;
        const data = readData();
        data.gradientParams = params;
        
        if (writeData(data)) {
            res.json({ success: true, message: '梯度参数保存成功' });
        } else {
            res.status(500).json({ success: false, message: '保存失败' });
        }
    } catch (error) {
        console.error('保存梯度参数错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/gradient-params', (req, res) => {
    try {
        const data = readData();
        res.json({
            success: true,
            params: data.gradientParams || {}
        });
    } catch (error) {
        console.error('获取梯度参数错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.delete('/api/games/:id', (req, res) => {
    try {
        const data = readData();
        const gameIndex = data.games.findIndex(g => g.id === parseInt(req.params.id));
        
        if (gameIndex !== -1) {
            data.games.splice(gameIndex, 1);
            writeData(data);
            res.json({ success: true, message: '删除成功' });
        } else {
            res.status(404).json({ success: false, message: '游戏记录不存在' });
        }
    } catch (error) {
        console.error('删除游戏记录错误:', error);
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.listen(PORT, () => {
    console.log(`
=========================================
  花粉管生长模拟服务器已启动
  访问地址: http://localhost:${PORT}
  API端口: ${PORT}
=========================================
  可用API端点:
  GET  /api/games          - 获取游戏列表
  POST /api/games          - 保存游戏数据
  GET  /api/games/:id      - 获取游戏详情
  GET  /api/stats          - 获取统计数据
  GET  /api/gradient-params - 获取梯度参数
  POST /api/gradient-params - 保存梯度参数
=========================================
    `);
});
