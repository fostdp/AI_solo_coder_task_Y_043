class GradientField {
    constructor(width, height, resolution = 10) {
        this.width = width;
        this.height = height;
        this.resolution = resolution;
        this.cols = Math.ceil(width / resolution);
        this.rows = Math.ceil(height / resolution);
        this.field = [];
        this.ovulePosition = { x: width / 2, y: height * 0.8 };
        this.ovuleRadius = 40;
        this.gradientStrength = 0.7;
        this.baselineGradient = 0.3;
        this.obstacles = [];
    }

    setOvulePosition(x, y) {
        this.ovulePosition = { x, y };
    }

    addObstacle(x, y, radius) {
        this.obstacles.push({ x, y, radius });
    }

    clearObstacles() {
        this.obstacles = [];
    }

    calculateField() {
        this.field = [];
        for (let y = 0; y < this.rows; y++) {
            this.field[y] = [];
            for (let x = 0; x < this.cols; x++) {
                const worldX = x * this.resolution + this.resolution / 2;
                const worldY = y * this.resolution + this.resolution / 2;
                this.field[y][x] = this.calculateConcentrationAt(worldX, worldY);
            }
        }
        return this.field;
    }

    calculateConcentrationAt(worldX, worldY) {
        const distToOvule = Math.sqrt(
            Math.pow(worldX - this.ovulePosition.x, 2) +
            Math.pow(worldY - this.ovulePosition.y, 2)
        );

        const maxDist = Math.sqrt(this.width * this.width + this.height * this.height);
        const gradientFromOvule = Math.max(0, 1 - distToOvule / (maxDist * 0.5));
        const yGradient = worldY / this.height;

        let obstacleInfluence = 0;
        for (const obs of this.obstacles) {
            const dist = Math.sqrt(
                Math.pow(worldX - obs.x, 2) +
                Math.pow(worldY - obs.y, 2)
            );
            if (dist < obs.radius * 2) {
                obstacleInfluence = Math.max(obstacleInfluence, 1 - dist / (obs.radius * 2));
            }
        }

        let concentration = gradientFromOvule * this.gradientStrength + yGradient * this.baselineGradient;
        concentration = concentration * (1 - obstacleInfluence * 0.5);

        return Math.min(1, Math.max(0, concentration));
    }

    getConcentrationAt(worldX, worldY) {
        const gridX = Math.floor(worldX / this.resolution);
        const gridY = Math.floor(worldY / this.resolution);

        if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
            return this.field[gridY][gridX];
        }
        return 0;
    }

    getGradientAt(worldX, worldY) {
        const current = this.getConcentrationAt(worldX, worldY);
        const right = this.getConcentrationAt(worldX + this.resolution, worldY);
        const down = this.getConcentrationAt(worldX, worldY + this.resolution);
        const left = this.getConcentrationAt(worldX - this.resolution, worldY);
        const up = this.getConcentrationAt(worldX, worldY - this.resolution);

        const dx = (right - left) / 2;
        const dy = (down - up) / 2;

        const magnitude = Math.sqrt(dx * dx + dy * dy);
        if (magnitude > 0) {
            return { dx: dx / magnitude, dy: dy / magnitude, magnitude };
        }
        return { dx: 0, dy: 0, magnitude: 0 };
    }

    getGradientDirection(worldX, worldY) {
        const gradient = this.getGradientAt(worldX, worldY);
        return { dx: gradient.dx, dy: gradient.dy };
    }

    getGradientMagnitude(worldX, worldY) {
        return this.getGradientAt(worldX, worldY).magnitude;
    }

    isNearOvule(worldX, worldY, threshold = undefined) {
        if (threshold === undefined) threshold = this.ovuleRadius;
        const dist = Math.sqrt(
            Math.pow(worldX - this.ovulePosition.x, 2) +
            Math.pow(worldY - this.ovulePosition.y, 2)
        );
        return dist < threshold;
    }

    render(ctx, options = {}) {
        const { showVectors = false, alpha = 1 } = options;

        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                const concentration = this.field[y][x];
                const r = Math.floor(255);
                const g = Math.floor(255 - concentration * 180);
                const b = Math.floor(230 - concentration * 200);

                ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.3 + concentration * 0.4) * alpha})`;
                ctx.fillRect(
                    x * this.resolution,
                    y * this.resolution,
                    this.resolution,
                    this.resolution
                );
            }
        }

        if (showVectors) {
            this.renderVectors(ctx);
        }

        for (const obs of this.obstacles) {
            ctx.beginPath();
            ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(128, 90, 213, 0.4)';
            ctx.fill();
            ctx.strokeStyle = '#553cd5';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    renderVectors(ctx, step = 5) {
        ctx.strokeStyle = 'rgba(100, 100, 100, 0.3)';
        ctx.lineWidth = 1;

        for (let y = 0; y < this.rows; y += step) {
            for (let x = 0; x < this.cols; x += step) {
                const worldX = x * this.resolution + this.resolution / 2;
                const worldY = y * this.resolution + this.resolution / 2;
                const gradient = this.getGradientDirection(worldX, worldY);

                const scale = this.resolution * 2;
                ctx.beginPath();
                ctx.moveTo(worldX, worldY);
                ctx.lineTo(worldX + gradient.dx * scale, worldY + gradient.dy * scale);
                ctx.stroke();
            }
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GradientField;
}
