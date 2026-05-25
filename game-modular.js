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

        this.gradientField = new GradientField(800, 600, 10);
        this.gradientField.setOvulePosition(this.style.ovuleX, this.style.ovuleY);
        this.gradientField.calculateField();

        this.growth = new GrowthDynamics(this.gradientField, {
            baseSpeed: 2.5,
            speedSensitivity: 2,
            turnRate: 0.1,
            chemotaxisWeight: 0.5,
            randomWeight: 0.1
        });

        this.growth.reset(this.style.pollenStartX, this.style.pollenStartY);
        this.growth.setUserInput(this.style.pollenStartX, this.style.pollenStartY + 200);

        this.showVectors = false;
        this.showCalciumPath = false;

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.draw();
    }

    setupEventListeners() {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.growth.setUserInput(x, y);
        });

        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetGame());

        document.getElementById('speedSlider').addEventListener('input', (e) => {
            const speed = parseInt(e.target.value);
            this.growth.baseSpeed = speed * 0.5;
            document.getElementById('speedValue').textContent = speed;
        });

        document.getElementById('sensitivitySlider').addEventListener('input', (e) => {
            const sensitivity = parseInt(e.target.value) / 100;
            this.growth.setChemotaxisSensitivity(sensitivity);
            document.getElementById('sensitivityValue').textContent = e.target.value + '%';
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'v') {
                this.showVectors = !this.showVectors;
                this.draw();
            }
            if (e.key === 'c') {
                this.showCalciumPath = !this.showCalciumPath;
                this.draw();
            }
        });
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

        this.growth.step();

        const { x, y } = this.growth.tipPosition;

        if (this.growth.hasReachedOvule()) {
            this.hasReachedOvule = true;
            this.endGame(true, '成功到达胚珠！');
            return;
        }

        if (this.checkBoundaryCollision(x, y)) {
            this.endGame(false, '花粉管触碰边界！');
            return;
        }

        this.updateScore();
    }

    checkBoundaryCollision(x, y) {
        const margin = 10;
        return x < this.style.left + margin || 
               x > this.style.right - margin ||
               y < this.style.top + margin || 
               y > this.style.bottom - margin;
    }

    updateScore() {
        const pathLength = this.growth.getPathLength();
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

    async endGame(success, message) {
        this.isRunning = false;
        clearInterval(this.timerInterval);

        if (success) {
            this.score += 500;
            document.getElementById('score').textContent = this.score;
        }

        await this.saveGameData(success);

        const modal = document.getElementById('gameOverModal');
        document.getElementById('modalTitle').textContent = success ? '🎉 成功！' : '💔 失败';
        document.getElementById('modalMessage').textContent = message;
        document.getElementById('finalScore').textContent = this.score;
        
        const pathLength = this.growth.getPathLength();
        const straightDistance = Math.sqrt(
            Math.pow(this.style.ovuleX - this.style.pollenStartX, 2) +
            Math.pow(this.style.ovuleY - this.style.pollenStartY, 2)
        );
        const efficiency = pathLength > 0 ? Math.min(100, Math.round((straightDistance / pathLength) * 100)) : 0;
        document.getElementById('finalEfficiency').textContent = efficiency + '%';
        
        modal.classList.add('active');
    }

    async saveGameData(success) {
        const gameData = {
            timestamp: new Date().toISOString(),
            success: success,
            score: this.score,
            pathLength: this.growth.getPathLength(),
            timeUsed: 60 - this.timeLeft,
            chemotaxisWeight: this.growth.chemotaxisWeight,
            baseSpeed: this.growth.baseSpeed,
            path: this.growth.path.slice(0, 200),
            finalDiagnostics: this.growth.getDiagnostics()
        };

        const savedGames = JSON.parse(localStorage.getItem('pollenTubeGames') || '[]');
        savedGames.push(gameData);
        localStorage.setItem('pollenTubeGames', JSON.stringify(savedGames));

        try {
            const response = await fetch('http://localhost:3000/api/games', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(gameData)
            });
            
            if (response.ok) {
                console.log('游戏数据已保存到服务器');
            }
        } catch (error) {
            console.log('服务器连接失败，数据已保存在本地');
        }
    }

    resetGame() {
        this.isRunning = false;
        this.hasReachedOvule = false;
        clearInterval(this.timerInterval);

        this.timeLeft = 60;
        this.score = 0;

        this.growth.reset(this.style.pollenStartX, this.style.pollenStartY);
        this.gradientField.calculateField();

        document.getElementById('timer').textContent = this.timeLeft;
        document.getElementById('score').textContent = this.score;
        document.getElementById('efficiency').textContent = '0%';
        document.getElementById('gameOverModal').classList.remove('active');

        this.draw();
    }

    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.gradientField.render(ctx, { showVectors: this.showVectors });
        this.drawStyle();
        this.drawOvule();
        this.growth.renderPath(ctx, { showCalcium: this.showCalciumPath });
        this.drawPollen();
        this.drawDiagnostics();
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

    drawPollen() {
        const ctx = this.ctx;
        const x = this.style.pollenStartX;
        const y = this.style.pollenStartY;

        ctx.beginPath();
        ctx.arc(x, y - 15, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd700';
        ctx.fill();
        ctx.strokeStyle = '#daa520';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#7a5c4a';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('花粉粒', x, y + 15);
    }

    drawDiagnostics() {
        const ctx = this.ctx;
        const diagnostics = this.growth.getDiagnostics();

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(660, 20, 130, 140);

        ctx.fillStyle = '#fff';
        ctx.font = '11px monospace';
        ctx.textAlign = 'left';

        const lines = [
            `浓度: ${diagnostics.concentration.toFixed(2)}`,
            `速度: ${diagnostics.speed.toFixed(2)}`,
            `角度: ${(diagnostics.angle * 180 / Math.PI).toFixed(1)}°`,
            `梯度: ${diagnostics.gradient.magnitude.toFixed(3)}`,
            `路径: ${diagnostics.pathPoints}点`,
            `长度: ${diagnostics.pathLength.toFixed(1)}px`,
            `[V] 显示向量`,
            `[C] 钙浓度`
        ];

        lines.forEach((line, i) => {
            ctx.fillText(line, 670, 38 + i * 16);
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new PollenTubeGame();
});
