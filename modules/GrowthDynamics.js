class GrowthDynamics {
    constructor(gradientField, options = {}) {
        this.gradientField = gradientField;
        this.baseSpeed = options.baseSpeed || 2.5;
        this.speedSensitivity = options.speedSensitivity || 2;
        this.turnRate = options.turnRate || 0.1;
        this.chemotaxisWeight = options.chemotaxisWeight || 0.5;
        this.randomWeight = options.randomWeight || 0.1;
        this.calciumExponent = options.calciumExponent || 1.5;
        this.randomTurnRange = options.randomTurnRange || Math.PI * 0.6;
        this.biasCorrection = options.biasCorrection !== false;
        this.biasCorrectionRate = options.biasCorrectionRate || 0.05;
        
        this.tipPosition = { x: 400, y: 80 };
        this.tipAngle = Math.PI / 2;
        this.targetAngle = Math.PI / 2;
        this.path = [];
        this.angleBias = 0;
        this.biasDecayRate = 0.01;
        this.userInput = { x: 400, y: 300 };
        this.userWeight = 0.5;
        
        this._initPRNG(options.seed || null);
    }

    _initPRNG(seed = null) {
        if (typeof XorshiftPRNG !== 'undefined') {
            this.prng = new XorshiftPRNG(seed);
        } else {
            this._fallbackSeed = seed !== null ? seed : Date.now();
        }
    }

    _random() {
        if (this.prng) {
            return this.prng.next();
        }
        this._fallbackSeed = (this._fallbackSeed * 9301 + 49297) % 233280;
        return this._fallbackSeed / 233280;
    }

    _randomRange(min, max) {
        return min + this._random() * (max - min);
    }

    reset(startX, startY, seed = null) {
        this.tipPosition = { x: startX, y: startY };
        this.tipAngle = Math.PI / 2;
        this.targetAngle = Math.PI / 2;
        this.path = [];
        this.angleBias = 0;
        this._initPRNG(seed);
    }

    setUserInput(x, y) {
        this.userInput = { x, y };
    }

    setChemotaxisSensitivity(sensitivity) {
        this.chemotaxisWeight = sensitivity;
        this.userWeight = 1 - sensitivity;
    }

    getLocalConcentration() {
        return this.gradientField.getConcentrationAt(this.tipPosition.x, this.tipPosition.y);
    }

    getLocalGradient() {
        return this.gradientField.getGradientAt(this.tipPosition.x, this.tipPosition.y);
    }

    calculateEffectiveSpeed() {
        const concentration = this.getLocalConcentration();
        const calciumFactor = 0.5 + Math.pow(concentration, this.calciumExponent) * this.speedSensitivity;
        return this.baseSpeed * calciumFactor;
    }

    calculateTargetAngle() {
        this.angleBias *= (1 - this.biasDecayRate);
        
        if (this.biasCorrection) {
            const targetBias = this._randomRange(-0.1, 0.1);
            this.angleBias += (targetBias - this.angleBias) * this.biasCorrectionRate;
        }
        
        if (this.chemotaxisWeight <= 0.01) {
            const randomAngle = this._randomRange(
                -this.randomTurnRange / 2,
                this.randomTurnRange / 2
            );
            return this.tipAngle + randomAngle + this.angleBias;
        }

        const gradient = this.getLocalGradient();
        
        if (gradient.magnitude < 0.01) {
            const randomAngle = this._randomRange(
                -this.randomTurnRange / 2,
                this.randomTurnRange / 2
            );
            return this.tipAngle + randomAngle + this.angleBias;
        }

        const gradientAngle = Math.atan2(gradient.dy, gradient.dx);
        const userDx = this.userInput.x - this.tipPosition.x;
        const userDy = this.userInput.y - this.tipPosition.y;
        const userAngle = Math.atan2(userDy, userDx);
        
        const randomAngle = this._randomRange(
            -Math.PI * 0.1 * this.randomWeight,
            Math.PI * 0.1 * this.randomWeight
        );
        
        return userAngle * this.userWeight + 
               gradientAngle * this.chemotaxisWeight + 
               randomAngle + 
               this.angleBias;
    }

    updateAngle() {
        this.targetAngle = this.calculateTargetAngle();
        
        let angleDiff = this.targetAngle - this.tipAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        this.tipAngle += angleDiff * this.turnRate;
    }

    calculateNextPosition() {
        const speed = this.calculateEffectiveSpeed();
        const newX = this.tipPosition.x + Math.cos(this.tipAngle) * speed;
        const newY = this.tipPosition.y + Math.sin(this.tipAngle) * speed;
        return { x: newX, y: newY };
    }

    step() {
        this.updateAngle();
        const nextPos = this.calculateNextPosition();
        
        const pathPoint = {
            x: nextPos.x,
            y: nextPos.y,
            angle: this.tipAngle,
            concentration: this.getLocalConcentration(),
            speed: this.calculateEffectiveSpeed(),
            timestamp: Date.now()
        };
        
        this.path.push(pathPoint);
        this.tipPosition = { x: nextPos.x, y: nextPos.y };
        
        return pathPoint;
    }

    simulateSteps(numSteps) {
        const results = [];
        for (let i = 0; i < numSteps; i++) {
            results.push(this.step());
        }
        return results;
    }

    hasReachedOvule() {
        return this.gradientField.isNearOvule(this.tipPosition.x, this.tipPosition.y);
    }

    getPathLength() {
        let length = 0;
        for (let i = 1; i < this.path.length; i++) {
            const dx = this.path[i].x - this.path[i-1].x;
            const dy = this.path[i].y - this.path[i-1].y;
            length += Math.sqrt(dx * dx + dy * dy);
        }
        return length;
    }

    renderPath(ctx, options = {}) {
        const { showCalcium = false, lineWidth = 6 } = options;
        
        if (this.path.length < 2) return;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (showCalcium) {
            for (let i = 1; i < this.path.length; i++) {
                const prev = this.path[i-1];
                const curr = this.path[i];
                const concentration = curr.concentration || 0;
                
                const r = Math.floor(74 + concentration * 100);
                const g = Math.floor(156 - concentration * 50);
                const b = Math.floor(93 + concentration * 80);
                
                ctx.beginPath();
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(curr.x, curr.y);
                ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
                ctx.lineWidth = lineWidth;
                ctx.stroke();
            }
        } else {
            ctx.beginPath();
            ctx.moveTo(this.path[0].x, this.path[0].y);
            for (let i = 1; i < this.path.length; i++) {
                ctx.lineTo(this.path[i].x, this.path[i].y);
            }
            ctx.strokeStyle = '#4a9c5d';
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        }

        this.renderTip(ctx);
    }

    renderTip(ctx) {
        ctx.beginPath();
        ctx.arc(this.tipPosition.x, this.tipPosition.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#2d6a3e';
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(this.tipPosition.x, this.tipPosition.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#4a9c5d';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(this.tipPosition.x, this.tipPosition.y);
        ctx.lineTo(
            this.tipPosition.x + Math.cos(this.tipAngle) * 15,
            this.tipPosition.y + Math.sin(this.tipAngle) * 15
        );
        ctx.strokeStyle = '#1a472a';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    getDiagnostics() {
        return {
            position: { ...this.tipPosition },
            angle: this.tipAngle,
            targetAngle: this.targetAngle,
            concentration: this.getLocalConcentration(),
            speed: this.calculateEffectiveSpeed(),
            gradient: this.getLocalGradient(),
            pathLength: this.getPathLength(),
            pathPoints: this.path.length
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GrowthDynamics;
}
