class PollenTubeGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = 800;
        this.canvas.height = 600;
        
        this.isRunning = false;
        this.hasReachedOvule = false;
        this.timeLeft = 60;
        this.score = 0;
        this.growthSpeed = 5;
        this.chemotaxisSensitivity = 0.5;
        this.randomSeed = Date.now();
        
        this.style = {
            left: 150,
            right: 650,
            top: 50,
            bottom: 550,
            ovuleX: 400,
            ovuleY: 500,
            ovuleRadius: 40,
            pollenStartX: 400,
            pollenStartY: 80
        };
        
        this.pollenTube = {
            path: [],
            tipX: this.style.pollenStartX,
            tipY: this.style.pollenStartY,
            angle: Math.PI / 2,
            targetAngle: Math.PI / 2
        };
        
        this.gradientField = [];
        this.gradientResolution = 10;
        
        this.mouseX = this.style.pollenStartX;
        this.mouseY = this.style.pollenStartY;
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.calculateGradientField();
        this.resetGame();
        this.draw();
    }
    
    setupEventListeners() {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouseX = e.clientX - rect.left;
            this.mouseY = e.clientY - rect.top;
        });
        
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetGame());
        document.getElementById('restartBtn').addEventListener('click', () => {
            this.hideModal();
            this.resetGame();
            this.startGame();
        });
        
        document.getElementById('speedSlider').addEventListener('input', (e) => {
            this.growthSpeed = parseInt(e.target.value);
            document.getElementById('speedValue').textContent = this.growthSpeed;
        });
        
        document.getElementById('sensitivitySlider').addEventListener('input', (e) => {
            this.chemotaxisSensitivity = parseInt(e.target.value) / 100;
            document.getElementById('sensitivityValue').textContent = e.target.value + '%';
        });
    }
    
    calculateGradientField() {
        const cols = Math.ceil(this.canvas.width / this.gradientResolution);
        const rows = Math.ceil(this.canvas.height / this.gradientResolution);
        
        this.gradientField = [];
        
        for (let y = 0; y < rows; y++) {
            this.gradientField[y] = [];
            for (let x = 0; x < cols; x++) {
                const worldX = x * this.gradientResolution + this.gradientResolution / 2;
                const worldY = y * this.gradientResolution + this.gradientResolution / 2;
                
                const distToOvule = Math.sqrt(
                    Math.pow(worldX - this.style.ovuleX, 2) + 
                    Math.pow(worldY - this.style.ovuleY, 2)
                );
                
                const maxDist = Math.sqrt(
                    Math.pow(this.canvas.width, 2) + Math.pow(this.canvas.height, 2)
                );
                
                const gradientFromOvule = Math.max(0, 1 - distToOvule / (maxDist * 0.5));
                
                const yGradient = worldY / this.canvas.height;
                
                const concentration = gradientFromOvule * 0.7 + yGradient * 0.3;
                this.gradientField[y][x] = Math.min(1, Math.max(0, concentration));
            }
        }
    }
    
    getGradientAt(x, y) {
        const gridX = Math.floor(x / this.gradientResolution);
        const gridY = Math.floor(y / this.gradientResolution);
        
        if (gridY >= 0 && gridY < this.gradientField.length && 
            gridX >= 0 && gridX < this.gradientField[0].length) {
            return this.gradientField[gridY][gridX];
        }
        return 0;
    }
    
    seededRandom() {
        this.randomSeed = (this.randomSeed * 9301 + 49297) % 233280;
        return this.randomSeed / 233280;
    }
    
    getGradientDirection(x, y) {
        const current = this.getGradientAt(x, y);
        const right = this.getGradientAt(x + this.gradientResolution, y);
        const down = this.getGradientAt(x, y + this.gradientResolution);
        
        const dx = right - current;
        const dy = down - current;
        
        const magnitude = Math.sqrt(dx * dx + dy * dy);
        if (magnitude > 0) {
            return { dx: dx / magnitude, dy: dy / magnitude };
        }
        return { dx: 0, dy: 0 };
    }
    
    startGame() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.timerInterval = setInterval(() => this.updateTimer(), 1000);
        this.gameLoop();
    }
    
    updateTimer() {
        this.timeLeft--;
        document.getElementById('timer').textContent = this.timeLeft;
        
        if (this.timeLeft <= 0) {
            this.endGame(false, '时间耗尽！');
        }
    }
    
    gameLoop() {
        if (!this.isRunning) return;
        
        this.update();
        this.draw();
        
        requestAnimationFrame(() => this.gameLoop());
    }
    
    update() {
        if (!this.isRunning || this.hasReachedOvule) return;
        
        const dx = this.mouseX - this.pollenTube.tipX;
        const dy = this.mouseY - this.pollenTube.tipY;
        const userAngle = Math.atan2(dy, dx);
        
        let targetAngle;
        const sensitivity = this.chemotaxisSensitivity;
        
        if (sensitivity <= 0.01) {
            const randomAngle = (this.seededRandom() - 0.5) * Math.PI * 0.8;
            targetAngle = this.pollenTube.angle + randomAngle;
        } else {
            const gradientDir = this.getGradientDirection(this.pollenTube.tipX, this.pollenTube.tipY);
            const gradientAngle = Math.atan2(gradientDir.dy, gradientDir.dx);
            
            const gradientMagnitude = Math.sqrt(gradientDir.dx * gradientDir.dx + gradientDir.dy * gradientDir.dy);
            
            if (gradientMagnitude < 0.01) {
                const randomAngle = (this.seededRandom() - 0.5) * Math.PI * 0.8;
                targetAngle = this.pollenTube.angle + randomAngle;
            } else {
                const userWeight = 1 - sensitivity;
                const gradientWeight = sensitivity;
                targetAngle = userAngle * userWeight + gradientAngle * gradientWeight;
            }
        }
        
        this.pollenTube.targetAngle = targetAngle;
        
        let angleDiff = this.pollenTube.targetAngle - this.pollenTube.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        this.pollenTube.angle += angleDiff * 0.1;
        
        const newX = this.pollenTube.tipX + Math.cos(this.pollenTube.angle) * this.growthSpeed * 0.5;
        const newY = this.pollenTube.tipY + Math.sin(this.pollenTube.angle) * this.growthSpeed * 0.5;
        
        if (this.checkOvuleReachedAtPosition(newX, newY)) {
            this.hasReachedOvule = true;
            this.pollenTube.path.push({ x: newX, y: newY });
            this.pollenTube.tipX = newX;
            this.pollenTube.tipY = newY;
            this.endGame(true, '成功到达胚珠！');
            return;
        }
        
        if (this.checkBoundaryCollision(newX, newY)) {
            this.pollenTube.path.push({ x: newX, y: newY });
            this.pollenTube.tipX = newX;
            this.pollenTube.tipY = newY;
            this.endGame(false, '花粉管触碰边界！');
            return;
        }
        
        this.pollenTube.path.push({ x: newX, y: newY });
        this.pollenTube.tipX = newX;
        this.pollenTube.tipY = newY;
        
        this.updateScore();
    }
    
    checkBoundaryCollision(x, y) {
        const margin = 10;
        if (x < this.style.left + margin || x > this.style.right - margin) {
            return true;
        }
        if (y < this.style.top + margin || y > this.style.bottom - margin) {
            return true;
        }
        return false;
    }
    
    checkOvuleReachedAtPosition(x, y) {
        const dist = Math.sqrt(
            Math.pow(x - this.style.ovuleX, 2) +
            Math.pow(y - this.style.ovuleY, 2)
        );
        return dist < this.style.ovuleRadius;
    }
    
    checkOvuleReached() {
        return this.checkOvuleReachedAtPosition(this.pollenTube.tipX, this.pollenTube.tipY);
    }
    
    updateScore() {
        const pathLength = this.calculatePathLength();
        const straightDistance = Math.sqrt(
            Math.pow(this.style.ovuleX - this.style.pollenStartX, 2) +
            Math.pow(this.style.ovuleY - this.style.pollenStartY, 2)
        );
        const efficiency = Math.min(100, Math.round((straightDistance / pathLength) * 100));
        
        const timeBonus = this.timeLeft * 2;
        const baseScore = pathLength > 0 ? efficiency * 5 : 0;
        
        this.score = Math.max(0, baseScore + timeBonus);
        
        document.getElementById('score').textContent = this.score;
        document.getElementById('efficiency').textContent = efficiency + '%';
    }
    
    calculatePathLength() {
        let length = 0;
        for (let i = 1; i < this.pollenTube.path.length; i++) {
            const dx = this.pollenTube.path[i].x - this.pollenTube.path[i-1].x;
            const dy = this.pollenTube.path[i].y - this.pollenTube.path[i-1].y;
            length += Math.sqrt(dx * dx + dy * dy);
        }
        return length;
    }
    
    async endGame(success, message) {
        this.isRunning = false;
        clearInterval(this.timerInterval);
        
        const pathLength = this.calculatePathLength();
        const straightDistance = Math.sqrt(
            Math.pow(this.style.ovuleX - this.style.pollenStartX, 2) +
            Math.pow(this.style.ovuleY - this.style.pollenStartY, 2)
        );
        const efficiency = pathLength > 0 ? Math.min(100, Math.round((straightDistance / pathLength) * 100)) : 0;
        
        if (success) {
            this.score += 500;
            document.getElementById('score').textContent = this.score;
        }
        
        await this.saveGameData(success, efficiency, pathLength);
        
        this.showModal(success ? '🎉 成功！' : '💔 失败', message, this.score, efficiency);
    }
    
    async saveGameData(success, efficiency, pathLength) {
        const gameData = {
            timestamp: new Date().toISOString(),
            success: success,
            score: this.score,
            efficiency: efficiency,
            pathLength: pathLength,
            timeUsed: 60 - this.timeLeft,
            growthSpeed: this.growthSpeed,
            chemotaxisSensitivity: this.chemotaxisSensitivity,
            path: this.pollenTube.path.slice(0, 100)
        };
        
        const savedGames = JSON.parse(localStorage.getItem('pollenTubeGames') || '[]');
        savedGames.push(gameData);
        localStorage.setItem('pollenTubeGames', JSON.stringify(savedGames));
        
        try {
            const response = await fetch('http://localhost:3000/api/games', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(gameData)
            });
            
            if (response.ok) {
                const result = await response.json();
                console.log('游戏数据已保存到服务器:', result);
            } else {
                console.log('服务器不可用，数据已保存在本地');
            }
        } catch (error) {
            console.log('服务器连接失败，数据已保存在本地:', error.message);
        }
    }
    
    showModal(title, message, score, efficiency) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalMessage').textContent = message;
        document.getElementById('finalScore').textContent = score;
        document.getElementById('finalEfficiency').textContent = efficiency + '%';
        document.getElementById('gameOverModal').classList.add('active');
    }
    
    hideModal() {
        document.getElementById('gameOverModal').classList.remove('active');
    }
    
    resetGame() {
        this.isRunning = false;
        this.hasReachedOvule = false;
        this.randomSeed = Date.now();
        clearInterval(this.timerInterval);
        
        this.timeLeft = 60;
        this.score = 0;
        
        this.pollenTube = {
            path: [],
            tipX: this.style.pollenStartX,
            tipY: this.style.pollenStartY,
            angle: Math.PI / 2,
            targetAngle: Math.PI / 2
        };
        
        document.getElementById('timer').textContent = this.timeLeft;
        document.getElementById('score').textContent = this.score;
        document.getElementById('efficiency').textContent = '0%';
        
        this.draw();
    }
    
    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.drawGradientField();
        this.drawStyle();
        this.drawOvule();
        this.drawPollenTube();
        this.drawPollenTip();
    }
    
    drawGradientField() {
        const ctx = this.ctx;
        
        for (let y = 0; y < this.gradientField.length; y++) {
            for (let x = 0; x < this.gradientField[y].length; x++) {
                const concentration = this.gradientField[y][x];
                const r = Math.floor(255);
                const g = Math.floor(255 - concentration * 180);
                const b = Math.floor(230 - concentration * 200);
                
                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.3 + concentration * 0.4})`;
                ctx.fillRect(
                    x * this.gradientResolution,
                    y * this.gradientResolution,
                    this.gradientResolution,
                    this.gradientResolution
                );
            }
        }
    }
    
    drawStyle() {
        const ctx = this.ctx;
        
        ctx.fillStyle = '#f0e6d3';
        ctx.strokeStyle = '#c9a86c';
        ctx.lineWidth = 3;
        
        ctx.beginPath();
        ctx.moveTo(this.style.left, this.style.top);
        ctx.quadraticCurveTo(this.style.left - 20, this.style.top + 250, this.style.left - 10, this.style.bottom);
        ctx.lineTo(this.style.right + 10, this.style.bottom);
        ctx.quadraticCurveTo(this.style.right + 20, this.style.top + 250, this.style.right, this.style.top);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.strokeStyle = '#d4b896';
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
            const x = this.style.left + 20 + i * 80;
            ctx.beginPath();
            ctx.moveTo(x, this.style.top + 30);
            ctx.quadraticCurveTo(x + 10, this.style.top + 200, x - 5, this.style.bottom - 50);
            ctx.stroke();
        }
    }
    
    drawOvule() {
        const ctx = this.ctx;
        const x = this.style.ovuleX;
        const y = this.style.ovuleY;
        const r = this.style.ovuleRadius;
        
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, '#fff5f0');
        gradient.addColorStop(0.5, '#ffe4d6');
        gradient.addColorStop(1, '#ffccb8');
        
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.2, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = '#e8a890';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(x, y - 5, r * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd4c0';
        ctx.fill();
        ctx.strokeStyle = '#e8a890';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.fillStyle = '#7a5c4a';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('胚珠', x, y + r + 25);
    }
    
    drawPollenTube() {
        const ctx = this.ctx;
        
        if (this.pollenTube.path.length < 2) return;
        
        ctx.beginPath();
        ctx.moveTo(this.pollenTube.path[0].x, this.pollenTube.path[0].y);
        
        for (let i = 1; i < this.pollenTube.path.length; i++) {
            ctx.lineTo(this.pollenTube.path[i].x, this.pollenTube.path[i].y);
        }
        
        ctx.strokeStyle = '#4a9c5d';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        
        ctx.strokeStyle = '#6bc47a';
        ctx.lineWidth = 3;
        ctx.stroke();
    }
    
    drawPollenTip() {
        const ctx = this.ctx;
        const x = this.pollenTube.tipX;
        const y = this.pollenTube.tipY;
        
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#2d6a3e';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#4a9c5d';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(this.style.pollenStartX, this.style.pollenStartY - 15, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd700';
        ctx.fill();
        ctx.strokeStyle = '#daa520';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.fillStyle = '#7a5c4a';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('花粉粒', this.style.pollenStartX, this.style.pollenStartY + 15);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new PollenTubeGame();
});
