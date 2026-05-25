class XorshiftPRNG {
    constructor(seed = null) {
        if (seed === null) {
            seed = Date.now() ^ (Math.random() * 0x100000000);
        }
        this.state = new Uint32Array(4);
        this.seed(seed);
    }

    seed(seed) {
        let s = seed;
        for (let i = 0; i < 4; i++) {
            s = Math.imul(s ^ (s >>> 12), 0x45d9f3b);
            s = Math.imul(s ^ (s >>> 22), 0x45d9f3b);
            s = (s ^ (s >>> 17)) >>> 0;
            this.state[i] = s;
        }
    }

    next() {
        let t = this.state[3];
        const s = this.state[0];
        this.state[3] = this.state[2];
        this.state[2] = this.state[1];
        this.state[1] = s;

        t ^= t << 11;
        t ^= t >>> 8;
        this.state[0] = (t ^ s ^ (s >>> 19)) >>> 0;

        return this.state[0] / 0x100000000;
    }

    nextRange(min, max) {
        return min + this.next() * (max - min);
    }

    nextInt(min, max) {
        return Math.floor(this.nextRange(min, max + 1));
    }

    nextNormal(mean = 0, stdDev = 1) {
        let u1 = 0, u2 = 0;
        while (u1 === 0) u1 = this.next();
        while (u2 === 0) u2 = this.next();
        
        const R = Math.sqrt(-2.0 * Math.log(u1));
        const theta = 2.0 * Math.PI * u2;
        
        const z0 = R * Math.cos(theta);
        return mean + z0 * stdDev;
    }
}

class RandomWalker {
    constructor(seed = null, options = {}) {
        this.prng = new XorshiftPRNG(seed);
        this.options = {
            stepSize: options.stepSize || 1,
            turnRange: options.turnRange || Math.PI * 0.5,
            persistence: options.persistence || 0.7,
            biasCorrection: options.biasCorrection !== false,
            ...options
        };
        this.currentAngle = 0;
        this.position = { x: 0, y: 0 };
        this.angleBias = 0;
        this.biasDecayRate = 0.01;
        this.stepCount = 0;
    }

    reset(seed = null) {
        if (seed !== null) {
            this.prng.seed(seed);
        }
        this.currentAngle = 0;
        this.position = { x: 0, y: 0 };
        this.angleBias = 0;
        this.stepCount = 0;
    }

    nextStep() {
        this.stepCount++;
        
        const randomAngle = this.prng.nextRange(
            -this.options.turnRange / 2,
            this.options.turnRange / 2
        );
        
        this.angleBias *= (1 - this.biasDecayRate);
        
        if (this.options.biasCorrection) {
            const targetBias = this.prng.nextNormal(0, 0.1);
            this.angleBias += (targetBias - this.angleBias) * 0.05;
        }
        
        this.currentAngle += randomAngle + this.angleBias;
        
        const dx = Math.cos(this.currentAngle) * this.options.stepSize;
        const dy = Math.sin(this.currentAngle) * this.options.stepSize;
        
        this.position.x += dx;
        this.position.y += dy;
        
        return {
            x: this.position.x,
            y: this.position.y,
            angle: this.currentAngle,
            delta: { dx, dy }
        };
    }

    generateSteps(count) {
        const steps = [];
        for (let i = 0; i < count; i++) {
            steps.push(this.nextStep());
        }
        return steps;
    }
}

class RandomUtils {
    static createSeededPRNG(seed = null) {
        return new XorshiftPRNG(seed);
    }

    static createWalker(seed = null, options = {}) {
        return new RandomWalker(seed, options);
    }

    static shuffleArray(array, seed = null) {
        const prng = new XorshiftPRNG(seed);
        const result = [...array];
        
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(prng.next() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        
        return result;
    }

    static randomChoice(array, seed = null) {
        const prng = new XorshiftPRNG(seed);
        return array[Math.floor(prng.next() * array.length)];
    }

    static runRandomnessTest(prng, iterations = 10000) {
        const buckets = new Array(10).fill(0);
        let sum = 0;
        let sumSq = 0;
        let runs = 0;
        let prev = 0.5;
        
        for (let i = 0; i < iterations; i++) {
            const val = prng.next();
            sum += val;
            sumSq += val * val;
            
            const bucket = Math.min(9, Math.floor(val * 10));
            buckets[bucket]++;
            
            if (i > 0) {
                if ((val > 0.5 && prev <= 0.5) || (val <= 0.5 && prev > 0.5)) {
                    runs++;
                }
            }
            prev = val;
        }
        
        const mean = sum / iterations;
        const variance = sumSq / iterations - mean * mean;
        const stdDev = Math.sqrt(variance);
        
        const chiSquared = buckets.reduce((acc, count, i) => {
            const expected = iterations / 10;
            return acc + Math.pow(count - expected, 2) / expected;
        }, 0);
        
        const expectedRuns = (iterations + 1) / 2;
        
        return {
            mean,
            stdDev,
            chiSquared,
            runs,
            expectedRuns,
            buckets,
            uniformityScore: 1 - Math.abs(mean - 0.5) * 10,
            distributionScore: 1 - chiSquared / iterations * 10
        };
    }

    static testBiasCorrection(steps = 5000) {
        const walker = new RandomWalker(Date.now(), { biasCorrection: true });
        const positions = [];
        
        for (let i = 0; i < steps; i++) {
            positions.push(walker.nextStep());
        }
        
        const finalX = positions[positions.length - 1].x;
        const finalY = positions[positions.length - 1].y;
        const distance = Math.sqrt(finalX * finalX + finalY * finalY);
        
        let angleChanges = 0;
        for (let i = 1; i < positions.length; i++) {
            angleChanges += Math.abs(positions[i].angle - positions[i - 1].angle);
        }
        
        const totalDegrees = (angleChanges * 180 / Math.PI).toFixed(1);
        
        return {
            finalDistance: distance,
            totalAngleDegrees: totalDegrees,
            hasBias: Math.abs(finalX) > steps * 0.1 || Math.abs(finalY) > steps * 0.1,
            biasDirection: {
                x: finalX > 0 ? 'right' : 'left',
                y: finalY > 0 ? 'down' : 'up'
            }
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        XorshiftPRNG,
        RandomWalker,
        RandomUtils
    };
}
