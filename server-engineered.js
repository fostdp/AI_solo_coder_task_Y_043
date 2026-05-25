const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const CONFIG = {
    PORT: process.env.PORT || 3000,
    DATA_DIR: path.join(__dirname, 'data'),
    DATA_FILE: path.join(__dirname, 'data', 'game-data.json'),
    PENDING_FILE: path.join(__dirname, 'data', 'pending-queue.json'),
    ERROR_LOG_FILE: path.join(__dirname, 'data', 'error.log'),
    MAX_RETRY_ATTEMPTS: 5,
    RETRY_DELAY: 1000,
    MAX_PENDING_ITEMS: 100
};

function ensureDataDir() {
    if (!fs.existsSync(CONFIG.DATA_DIR)) {
        fs.mkdirSync(CONFIG.DATA_DIR, { recursive: true });
    }
}

class Logger {
    constructor(logFile) {
        this.logFile = logFile;
    }

    log(level, message, data = null) {
        const timestamp = new Date().toISOString();
        const logEntry = {
            timestamp,
            level,
            message,
            data
        };
        
        const logString = JSON.stringify(logEntry) + '\n';
        
        try {
            fs.appendFileSync(this.logFile, logString, 'utf8');
        } catch (error) {
            console.error('写入日志失败:', error.message);
        }
        
        if (level === 'ERROR') {
            console.error(`[${timestamp}] [${level}] ${message}`, data || '');
        } else {
            console.log(`[${timestamp}] [${level}] ${message}`);
        }
    }

    info(message, data = null) {
        this.log('INFO', message, data);
    }

    warn(message, data = null) {
        this.log('WARN', message, data);
    }

    error(message, data = null) {
        this.log('ERROR', message, data);
    }
}

class DataStore {
    constructor(dataFile, logger) {
        this.dataFile = dataFile;
        this.logger = logger;
        this.cache = null;
        this.lastModified = 0;
    }

    read() {
        try {
            if (fs.existsSync(this.dataFile)) {
                const stats = fs.statSync(this.dataFile);
                if (stats.mtime.getTime() !== this.lastModified || !this.cache) {
                    const data = fs.readFileSync(this.dataFile, 'utf8');
                    this.cache = JSON.parse(data);
                    this.lastModified = stats.mtime.getTime();
                }
                return this.cache;
            }
        } catch (error) {
            this.logger.error('读取数据文件失败', { error: error.message });
        }
        return { games: [], gradientParams: {}, version: 1 };
    }

    write(data) {
        try {
            const dataStr = JSON.stringify(data, null, 2);
            fs.writeFileSync(this.dataFile, dataStr, 'utf8');
            this.cache = data;
            this.lastModified = Date.now();
            return true;
        } catch (error) {
            this.logger.error('写入数据文件失败', { error: error.message });
            return false;
        }
    }
}

class RetryQueue {
    constructor(queueFile, logger, maxAttempts = 5) {
        this.queueFile = queueFile;
        this.logger = logger;
        this.maxAttempts = maxAttempts;
        this.queue = this.loadQueue();
        this.processing = false;
    }

    loadQueue() {
        try {
            if (fs.existsSync(this.queueFile)) {
                const data = fs.readFileSync(this.queueFile, 'utf8');
                return JSON.parse(data);
            }
        } catch (error) {
            this.logger.error('加载重试队列失败', { error: error.message });
        }
        return [];
    }

    saveQueue() {
        try {
            fs.writeFileSync(this.queueFile, JSON.stringify(this.queue, null, 2), 'utf8');
        } catch (error) {
            this.logger.error('保存重试队列失败', { error: error.message });
        }
    }

    add(item, type = 'game') {
        const queueItem = {
            id: crypto.randomUUID(),
            type,
            data: item,
            attempts: 0,
            createdAt: new Date().toISOString(),
            lastAttempt: null
        };
        
        this.queue.push(queueItem);
        this.saveQueue();
        this.logger.info('添加到重试队列', { id: queueItem.id, type });
        
        if (this.queue.length > CONFIG.MAX_PENDING_ITEMS) {
            this.queue = this.queue.slice(-CONFIG.MAX_PENDING_ITEMS);
            this.logger.warn('重试队列已满，移除旧项目', { queueSize: this.queue.length });
        }
        
        return queueItem.id;
    }

    async process(processor) {
        if (this.processing || this.queue.length === 0) return;
        
        this.processing = true;
        this.logger.info('开始处理重试队列', { queueSize: this.queue.length });
        
        const itemsToProcess = [...this.queue];
        const successfulIds = [];
        
        for (const item of itemsToProcess) {
            if (item.attempts >= this.maxAttempts) {
                this.logger.error('重试次数达到上限，放弃项目', { id: item.id });
                successfulIds.push(item.id);
                continue;
            }
            
            item.attempts++;
            item.lastAttempt = new Date().toISOString();
            
            try {
                const success = await processor(item);
                if (success) {
                    this.logger.info('重试成功', { id: item.id, attempts: item.attempts });
                    successfulIds.push(item.id);
                }
            } catch (error) {
                this.logger.error('处理重试项目失败', { id: item.id, error: error.message });
            }
        }
        
        this.queue = this.queue.filter(item => !successfulIds.includes(item.id));
        this.saveQueue();
        this.processing = false;
    }

    getStats() {
        return {
            total: this.queue.length,
            byAttempts: this.queue.reduce((acc, item) => {
                acc[item.attempts] = (acc[item.attempts] || 0) + 1;
                return acc;
            }, {})
        };
    }
}

class FallbackStorage {
    constructor(logger) {
        this.logger = logger;
        this.fallbackDir = path.join(CONFIG.DATA_DIR, 'fallback');
        ensureDataDir();
        if (!fs.existsSync(this.fallbackDir)) {
            fs.mkdirSync(this.fallbackDir, { recursive: true });
        }
    }

    save(data) {
        try {
            const timestamp = Date.now();
            const filename = path.join(this.fallbackDir, `fallback-${timestamp}.json`);
            fs.writeFileSync(filename, JSON.stringify(data, null, 2), 'utf8');
            this.logger.info('数据已保存到本地回退文件', { filename });
            return true;
        } catch (error) {
            this.logger.error('回退保存失败', { error: error.message });
            return false;
        }
    }

    list() {
        try {
            return fs.readdirSync(this.fallbackDir)
                .filter(f => f.endsWith('.json'))
                .sort()
                .reverse();
        } catch (error) {
            return [];
        }
    }

    restore(filename) {
        try {
            const filePath = path.join(this.fallbackDir, filename);
            const data = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            this.logger.error('恢复回退文件失败', { filename, error: error.message });
            return null;
        }
    }

    cleanup(daysToKeep = 7) {
        const files = this.list();
        const cutoff = Date.now() - daysToKeep * 24 * 60 * 60 * 1000;
        let deleted = 0;
        
        for (const file of files) {
            const timestamp = parseInt(file.split('-')[1]);
            if (timestamp < cutoff) {
                try {
                    fs.unlinkSync(path.join(this.fallbackDir, file));
                    deleted++;
                } catch (error) {
                    this.logger.error('清理回退文件失败', { file, error: error.message });
                }
            }
        }
        
        if (deleted > 0) {
            this.logger.info('清理过期回退文件', { deleted });
        }
    }
}

ensureDataDir();
const logger = new Logger(CONFIG.ERROR_LOG_FILE);
const dataStore = new DataStore(CONFIG.DATA_FILE, logger);
const retryQueue = new RetryQueue(CONFIG.PENDING_FILE, logger, CONFIG.MAX_RETRY_ATTEMPTS);
const fallbackStorage = new FallbackStorage(logger);

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));

app.use((req, res, next) => {
    req.startTime = Date.now();
    logger.info('请求开始', { method: req.method, path: req.path, ip: req.ip });
    next();
});

async function saveWithFallback(data, type = 'game') {
    try {
        const currentData = dataStore.read();
        
        if (type === 'game') {
            data.id = Date.now();
            data.createdAt = new Date().toISOString();
            currentData.games.unshift(data);
        } else if (type === 'params') {
            currentData.gradientParams = data;
        }
        
        const success = dataStore.write(currentData);
        
        if (success) {
            return { success: true, id: data.id };
        } else {
            const fallbackId = retryQueue.add(data, type);
            fallbackStorage.save({ type, data, fallbackId });
            return { 
                success: true, 
                fallback: true, 
                fallbackId,
                message: '已保存到本地缓存，将自动重试'
            };
        }
    } catch (error) {
        logger.error('保存操作失败', { type, error: error.message });
        const fallbackId = retryQueue.add(data, type);
        fallbackStorage.save({ type, data, fallbackId });
        return { 
            success: true, 
            fallback: true, 
            fallbackId,
            message: '服务器暂时不可用，数据已本地保存'
        };
    }
}

setInterval(() => {
    retryQueue.process(async (item) => {
        logger.info('处理重试项目', { id: item.id, attempts: item.attempts });
        
        try {
            const currentData = dataStore.read();
            
            if (item.type === 'game') {
                item.data.id = item.data.id || Date.now();
                item.data.createdAt = item.data.createdAt || new Date().toISOString();
                currentData.games.unshift(item.data);
            } else if (item.type === 'params') {
                currentData.gradientParams = item.data;
            }
            
            return dataStore.write(currentData);
        } catch (error) {
            logger.error('重试处理失败', { id: item.id, error: error.message });
            return false;
        }
    });
}, CONFIG.RETRY_DELAY);

setInterval(() => {
    fallbackStorage.cleanup(7);
}, 24 * 60 * 60 * 1000);

app.get('/health', (req, res) => {
    const stats = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        pendingQueue: retryQueue.getStats(),
        dataFileExists: fs.existsSync(CONFIG.DATA_FILE),
        dataFileSize: fs.existsSync(CONFIG.DATA_FILE) ? fs.statSync(CONFIG.DATA_FILE).size : 0
    };
    res.json(stats);
});

app.post('/api/games', async (req, res) => {
    try {
        const gameData = req.body;
        const result = await saveWithFallback(gameData, 'game');
        
        if (result.fallback) {
            res.status(202).json({
                success: true,
                message: result.message,
                fallbackId: result.fallbackId,
                id: gameData.id || result.id
            });
        } else {
            res.status(201).json({
                success: true,
                message: '游戏数据保存成功',
                id: result.id
            });
        }
    } catch (error) {
        logger.error('保存游戏数据错误', { error: error.message });
        const fallbackId = retryQueue.add(req.body, 'game');
        fallbackStorage.save({ type: 'game', data: req.body, fallbackId });
        
        res.status(500).json({
            success: true,
            fallback: true,
            fallbackId,
            message: '服务器暂时不可用，数据已本地保存'
        });
    }
});

app.get('/api/games', (req, res) => {
    try {
        const data = dataStore.read();
        const limit = parseInt(req.query.limit) || 50;
        const page = parseInt(req.query.page) || 0;
        const start = page * limit;
        const end = start + limit;
        const games = data.games.slice(start, end);
        
        res.json({
            success: true,
            total: data.games.length,
            page,
            limit,
            games
        });
    } catch (error) {
        logger.error('获取游戏数据错误', { error: error.message });
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/games/:id', (req, res) => {
    try {
        const data = dataStore.read();
        const game = data.games.find(g => g.id === parseInt(req.params.id));
        
        if (game) {
            res.json({ success: true, game });
        } else {
            res.status(404).json({ success: false, message: '游戏记录不存在' });
        }
    } catch (error) {
        logger.error('获取游戏详情错误', { error: error.message });
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/stats', (req, res) => {
    try {
        const data = dataStore.read();
        const games = data.games;
        
        const totalGames = games.length;
        const successfulGames = games.filter(g => g.success).length;
        const successRate = totalGames > 0 ? (successfulGames / totalGames * 100).toFixed(1) : 0;
        
        const avgScore = games.length > 0 
            ? (games.reduce((sum, g) => sum + (g.score || 0), 0) / games.length).toFixed(1)
            : 0;
            
        const avgEfficiency = games.length > 0
            ? (games.reduce((sum, g) => sum + (g.efficiency || 0), 0) / games.length).toFixed(1)
            : 0;

        const today = new Date().toDateString();
        const todayGames = games.filter(g => new Date(g.createdAt).toDateString() === today);
        const todaySuccess = todayGames.filter(g => g.success).length;
        
        res.json({
            success: true,
            stats: {
                totalGames,
                successfulGames,
                successRate,
                avgScore,
                avgEfficiency,
                todayGames: todayGames.length,
                todaySuccess
            },
            pendingQueue: retryQueue.getStats()
        });
    } catch (error) {
        logger.error('获取统计数据错误', { error: error.message });
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.post('/api/gradient-params', async (req, res) => {
    try {
        const params = req.body;
        const result = await saveWithFallback(params, 'params');
        
        if (result.fallback) {
            res.status(202).json({
                success: true,
                message: result.message,
                fallbackId: result.fallbackId
            });
        } else {
            res.json({ success: true, message: '梯度参数保存成功' });
        }
    } catch (error) {
        logger.error('保存梯度参数错误', { error: error.message });
        const fallbackId = retryQueue.add(req.body, 'params');
        fallbackStorage.save({ type: 'params', data: req.body, fallbackId });
        
        res.status(500).json({
            success: true,
            fallback: true,
            fallbackId,
            message: '服务器暂时不可用，参数已本地保存'
        });
    }
});

app.get('/api/gradient-params', (req, res) => {
    try {
        const data = dataStore.read();
        res.json({
            success: true,
            params: data.gradientParams || {}
        });
    } catch (error) {
        logger.error('获取梯度参数错误', { error: error.message });
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.delete('/api/games/:id', (req, res) => {
    try {
        const data = dataStore.read();
        const gameIndex = data.games.findIndex(g => g.id === parseInt(req.params.id));
        
        if (gameIndex !== -1) {
            data.games.splice(gameIndex, 1);
            const success = dataStore.write(data);
            
            if (success) {
                res.json({ success: true, message: '删除成功' });
            } else {
                res.status(500).json({ success: false, message: '删除失败' });
            }
        } else {
            res.status(404).json({ success: false, message: '游戏记录不存在' });
        }
    } catch (error) {
        logger.error('删除游戏记录错误', { error: error.message });
        res.status(500).json({ success: false, message: '服务器错误' });
    }
});

app.get('/api/queue/stats', (req, res) => {
    res.json({
        success: true,
        queue: retryQueue.getStats()
    });
});

app.post('/api/queue/process', async (req, res) => {
    await retryQueue.process(async (item) => true);
    res.json({
        success: true,
        message: '队列处理已触发',
        queue: retryQueue.getStats()
    });
});

app.get('/api/fallback/list', (req, res) => {
    const files = fallbackStorage.list();
    res.json({
        success: true,
        files,
        count: files.length
    });
});

app.get('/api/fallback/:filename', (req, res) => {
    const data = fallbackStorage.restore(req.params.filename);
    if (data) {
        res.json({ success: true, data });
    } else {
        res.status(404).json({ success: false, message: '文件不存在' });
    }
});

app.use((req, res) => {
    const duration = Date.now() - req.startTime;
    logger.info('请求完成', { 
        method: req.method, 
        path: req.path, 
        status: res.statusCode,
        duration: `${duration}ms`
    });
});

app.use((err, req, res, next) => {
    logger.error('未捕获的异常', { error: err.message, stack: err.stack });
    res.status(500).json({ success: false, message: '服务器内部错误' });
});

process.on('SIGTERM', () => {
    logger.info('收到 SIGTERM 信号，准备关闭服务器');
    retryQueue.saveQueue();
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('收到 SIGINT 信号，准备关闭服务器');
    retryQueue.saveQueue();
    process.exit(0);
});

process.on('uncaughtException', (error) => {
    logger.error('未捕获的异常', { error: error.message, stack: error.stack });
    retryQueue.saveQueue();
    process.exit(1);
});

app.listen(CONFIG.PORT, () => {
    logger.info('服务器已启动', { 
        port: CONFIG.PORT,
        url: `http://localhost:${CONFIG.PORT}`
    });
    console.log(`
=========================================
  花粉管生长模拟服务器已启动 (工程化版本)
  访问地址: http://localhost:${CONFIG.PORT}
  API端口: ${CONFIG.PORT}
=========================================
  可用API端点:
  GET  /health             - 健康检查
  GET  /api/games          - 获取游戏列表
  POST /api/games          - 保存游戏数据（含自动重试）
  GET  /api/games/:id      - 获取游戏详情
  GET  /api/stats          - 获取统计数据
  GET  /api/gradient-params - 获取梯度参数
  POST /api/gradient-params - 保存梯度参数
  GET  /api/queue/stats    - 重试队列状态
  POST /api/queue/process  - 触发队列处理
  GET  /api/fallback/list  - 本地回退文件列表
=========================================
  特性:
  ✓ 失败自动重试机制 (最多${CONFIG.MAX_RETRY_ATTEMPTS}次)
  ✓ 本地文件回退存储
  ✓ 结构化错误日志
  ✓ 内存缓存加速
  ✓ 健康检查端点
  ✓ 优雅关闭处理
=========================================
    `);
});
