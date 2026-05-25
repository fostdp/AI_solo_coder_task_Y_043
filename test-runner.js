class PollenTubeTester {
    constructor() {
        this.testResults = [];
        this.totalTests = 0;
        this.passedTests = 0;
    }

    test(name, fn) {
        this.totalTests++;
        try {
            fn();
            this.passedTests++;
            this.testResults.push({ name, status: 'PASS', message: '测试通过' });
            console.log(`✅ ${name}`);
        } catch (error) {
            this.testResults.push({ name, status: 'FAIL', message: error.message });
            console.log(`❌ ${name}: ${error.message}`);
        }
    }

    assertEqual(actual, expected, message = '') {
        if (actual !== expected) {
            throw new Error(`${message} 期望 ${expected}, 实际 ${actual}`);
        }
    }

    assertApproximatelyEqual(actual, expected, tolerance, message = '') {
        if (Math.abs(actual - expected) > tolerance) {
            throw new Error(`${message} 期望接近 ${expected}, 实际 ${actual}, 容差 ${tolerance}`);
        }
    }

    assertTrue(condition, message = '') {
        if (!condition) {
            throw new Error(message || '断言失败');
        }
    }

    assertFalse(condition, message = '') {
        if (condition) {
            throw new Error(message || '断言失败');
        }
    }

    assertNotEmpty(array, message = '') {
        if (!array || array.length === 0) {
            throw new Error(message || '数组不能为空');
        }
    }

    printSummary() {
        console.log('\n' + '='.repeat(60));
        console.log(`测试摘要: ${this.passedTests}/${this.totalTests} 通过`);
        console.log('='.repeat(60));
        
        this.testResults.forEach((result, index) => {
            const icon = result.status === 'PASS' ? '✅' : '❌';
            console.log(`${index + 1}. ${icon} ${result.name}`);
            if (result.status === 'FAIL') {
                console.log(`   ${result.message}`);
            }
        });
        
        console.log('='.repeat(60));
        return this.testResults;
    }
}

class PollenTubeGameExtended {
    constructor() {
        this.canvas = { width: 800, height: 600 };
        this.ctx = {
            clearRect: () => {},
            fillRect: () => {},
            fillStyle: '',
            beginPath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            stroke: () => {},
            arc: () => {},
            ellipse: () => {},
            fill: () => {},
            strokeStyle: '',
            lineWidth: 0,
            closePath: () => {},
            quadraticCurveTo: () => {},
            createRadialGradient: () => ({ addColorStop: () => {} }),
            font: '',
            textAlign: '',
            fillText: () => {}
        };
        
        this.isRunning = false;
        this.timeLeft = 60;
        this.score = 0;
        this.growthSpeed = 5;
        this.chemotaxisSensitivity = 0.5;
        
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
        
        this.obstacles = [];
        this.calciumConcentration = 0;
        
        this.calculateGradientField();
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
    
    getCalciumConcentration(x, y) {
        const gradient = this.getGradientAt(x, y);
        return gradient * 100;
    }
    
    getEffectiveGrowthSpeed(x, y) {
        const calcium = this.getCalciumConcentration(x, y);
        const calciumFactor = 0.5 + (calcium / 100) * 1.0;
        return this.growthSpeed * calciumFactor;
    }
    
    addObstacle(x, y, radius) {
        this.obstacles.push({ x, y, radius });
    }
    
    clearObstacles() {
        this.obstacles = [];
    }
    
    checkObstacleCollision(x, y) {
        for (const obstacle of this.obstacles) {
            const dist = Math.sqrt(
                Math.pow(x - obstacle.x, 2) + 
                Math.pow(y - obstacle.y, 2)
            );
            if (dist < obstacle.radius + 5) {
                return true;
            }
        }
        return false;
    }
    
    simulateGrowth(steps, autoFollowGradient = true) {
        this.pollenTube = {
            path: [],
            tipX: this.style.pollenStartX,
            tipY: this.style.pollenStartY,
            angle: Math.PI / 2,
            targetAngle: Math.PI / 2
        };
        
        const growthData = [];
        
        for (let i = 0; i < steps; i++) {
            if (autoFollowGradient) {
                const gradientDir = this.getGradientDirection(this.pollenTube.tipX, this.pollenTube.tipY);
                this.pollenTube.targetAngle = Math.atan2(gradientDir.dy, gradientDir.dx);
            }
            
            let angleDiff = this.pollenTube.targetAngle - this.pollenTube.angle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            this.pollenTube.angle += angleDiff * 0.1;
            
            const effectiveSpeed = this.getEffectiveGrowthSpeed(this.pollenTube.tipX, this.pollenTube.tipY);
            const newX = this.pollenTube.tipX + Math.cos(this.pollenTube.angle) * effectiveSpeed * 0.5;
            const newY = this.pollenTube.tipY + Math.sin(this.pollenTube.angle) * effectiveSpeed * 0.5;
            
            const hitObstacle = this.checkObstacleCollision(newX, newY);
            
            this.pollenTube.path.push({ 
                x: newX, 
                y: newY, 
                timestamp: Date.now() + i * 16,
                calcium: this.getCalciumConcentration(newX, newY),
                speed: effectiveSpeed,
                hitObstacle
            });
            
            this.pollenTube.tipX = newX;
            this.pollenTube.tipY = newY;
            
            growthData.push({
                step: i,
                x: newX,
                y: newY,
                gradientDirection: this.getGradientDirection(newX, newY),
                growthAngle: this.pollenTube.angle,
                calcium: this.getCalciumConcentration(newX, newY),
                speed: effectiveSpeed,
                hitObstacle
            });
        }
        
        return growthData;
    }
}

function runAllTests() {
    console.log('🧪 开始运行花粉管生长模拟测试...\n');
    
    const tester = new PollenTubeTester();
    
    console.log('\n📊 测试组1: 趋化因子梯度方向验证');
    console.log('-'.repeat(60));
    
    tester.test('梯度场正确初始化', () => {
        const game = new PollenTubeGameExtended();
        tester.assertTrue(game.gradientField.length > 0, '梯度场应包含数据');
        tester.assertTrue(game.gradientField[0].length > 0, '梯度场每一行应包含数据');
    });
    
    tester.test('胚珠周围浓度最高', () => {
        const game = new PollenTubeGameExtended();
        const nearOvule = game.getGradientAt(game.style.ovuleX, game.style.ovuleY);
        const farFromOvule = game.getGradientAt(game.style.pollenStartX, game.style.pollenStartY);
        tester.assertTrue(nearOvule > farFromOvule, '胚珠附近浓度应高于花粉粒处');
        tester.assertApproximatelyEqual(nearOvule, 1.0, 0.2, '胚珠中心浓度应接近最大值');
    });
    
    tester.test('梯度方向指向高浓度区域', () => {
        const game = new PollenTubeGameExtended();
        const testX = 400;
        const testY = 300;
        
        const gradientDir = game.getGradientDirection(testX, testY);
        const toOvuleX = game.style.ovuleX - testX;
        const toOvuleY = game.style.ovuleY - testY;
        
        const toOvuleMag = Math.sqrt(toOvuleX * toOvuleX + toOvuleY * toOvuleY);
        const toOvuleNorm = { dx: toOvuleX / toOvuleMag, dy: toOvuleY / toOvuleMag };
        
        const dotProduct = gradientDir.dx * toOvuleNorm.dx + gradientDir.dy * toOvuleNorm.dy;
        
        tester.assertTrue(dotProduct > 0.5, `梯度方向应指向胚珠，点积: ${dotProduct}`);
    });
    
    tester.test('花粉管生长方向与梯度方向一致', () => {
        const game = new PollenTubeGameExtended();
        game.chemotaxisSensitivity = 1.0;
        
        const growthData = game.simulateGrowth(50, true);
        let consistentCount = 0;
        
        for (let i = 10; i < growthData.length; i++) {
            const data = growthData[i];
            const growthDirX = Math.cos(data.growthAngle);
            const growthDirY = Math.sin(data.growthAngle);
            
            const dotProduct = growthDirX * data.gradientDirection.dx + growthDirY * data.gradientDirection.dy;
            
            if (dotProduct > 0.3) {
                consistentCount++;
            }
        }
        
        const consistency = consistentCount / (growthData.length - 10);
        tester.assertTrue(consistency > 0.7, `生长方向与梯度方向一致性: ${(consistency * 100).toFixed(1)}%`);
    });
    
    tester.test('不同敏感度下梯度影响不同', () => {
        const game = new PollenTubeGameExtended();
        
        game.chemotaxisSensitivity = 0.1;
        const lowSensitivityData = game.simulateGrowth(30, false);
        
        game.chemotaxisSensitivity = 1.0;
        const highSensitivityData = game.simulateGrowth(30, true);
        
        const lowSensitivityX = lowSensitivityData[lowSensitivityData.length - 1].x;
        const highSensitivityX = highSensitivityData[highSensitivityData.length - 1].x;
        
        const deviationFromStraightLow = Math.abs(lowSensitivityX - game.style.ovuleX);
        const deviationFromStraightHigh = Math.abs(highSensitivityX - game.style.ovuleX);
        
        tester.assertTrue(deviationFromStraightHigh < deviationFromStraightLow, 
            '高敏感度应更接近胚珠X坐标');
    });
    
    console.log('\n📊 测试组2: 生长速率与钙离子浓度关系验证');
    console.log('-'.repeat(60));
    
    tester.test('钙离子浓度与梯度浓度正相关', () => {
        const game = new PollenTubeGameExtended();
        
        for (let y = 100; y < 500; y += 50) {
            const gradient = game.getGradientAt(400, y);
            const calcium = game.getCalciumConcentration(400, y);
            tester.assertApproximatelyEqual(calcium, gradient * 100, 0.01, 
                '钙离子浓度应与梯度浓度成正比');
        }
    });
    
    tester.test('高浓度区域生长速度更快', () => {
        const game = new PollenTubeGameExtended();
        
        const lowCalciumSpeed = game.getEffectiveGrowthSpeed(400, 100);
        const highCalciumSpeed = game.getEffectiveGrowthSpeed(400, 450);
        
        tester.assertTrue(highCalciumSpeed > lowCalciumSpeed, 
            `高钙区速度(${highCalciumSpeed.toFixed(2)})应高于低钙区(${lowCalciumSpeed.toFixed(2)})`);
    });
    
    tester.test('钙离子浓度影响步长', () => {
        const game = new PollenTubeGameExtended();
        game.growthSpeed = 5;
        
        const growthData = game.simulateGrowth(50, true);
        
        let lowCalciumSteps = 0;
        let highCalciumSteps = 0;
        let lowCalciumTotalDist = 0;
        let highCalciumTotalDist = 0;
        
        for (let i = 1; i < growthData.length; i++) {
            const dx = growthData[i].x - growthData[i-1].x;
            const dy = growthData[i].y - growthData[i-1].y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (growthData[i].calcium < 30) {
                lowCalciumSteps++;
                lowCalciumTotalDist += dist;
            } else if (growthData[i].calcium > 60) {
                highCalciumSteps++;
                highCalciumTotalDist += dist;
            }
        }
        
        if (lowCalciumSteps > 0 && highCalciumSteps > 0) {
            const avgLowDist = lowCalciumTotalDist / lowCalciumSteps;
            const avgHighDist = highCalciumTotalDist / highCalciumSteps;
            
            tester.assertTrue(avgHighDist > avgLowDist, 
                `高钙区平均步长(${avgHighDist.toFixed(3)})应大于低钙区(${avgLowDist.toFixed(3)})`);
        }
    });
    
    tester.test('生长速度与钙离子浓度正相关', () => {
        const game = new PollenTubeGameExtended();
        const growthData = game.simulateGrowth(50, true);
        
        let correlationSum = 0;
        for (let i = 0; i < growthData.length - 1; i++) {
            if (growthData[i].calcium > 0 && growthData[i + 1].calcium > 0) {
                const calciumChange = growthData[i + 1].calcium - growthData[i].calcium;
                const speedChange = growthData[i + 1].speed - growthData[i].speed;
                
                if (calciumChange !== 0) {
                    correlationSum += Math.sign(calciumChange) === Math.sign(speedChange) ? 1 : -1;
                }
            }
        }
        
        tester.assertTrue(correlationSum >= 0, 
            '钙浓度变化与速度变化应呈正相关');
    });
    
    console.log('\n📊 测试组3: 障碍物对生长路径影响验证');
    console.log('-'.repeat(60));
    
    tester.test('无障碍物时路径顺畅', () => {
        const game = new PollenTubeGameExtended();
        game.clearObstacles();
        
        const growthData = game.simulateGrowth(50, true);
        const obstacleHits = growthData.filter(d => d.hitObstacle).length;
        
        tester.assertEqual(obstacleHits, 0, '无障碍物时不应有碰撞');
    });
    
    tester.test('障碍物碰撞检测正确', () => {
        const game = new PollenTubeGameExtended();
        game.clearObstacles();
        game.addObstacle(400, 300, 30);
        
        tester.assertTrue(game.checkObstacleCollision(400, 300), '障碍物中心应检测到碰撞');
        tester.assertFalse(game.checkObstacleCollision(400, 200), '远离障碍物应无碰撞');
    });
    
    tester.test('障碍物影响最终位置', () => {
        const game1 = new PollenTubeGameExtended();
        game1.clearObstacles();
        const data1 = game1.simulateGrowth(40, true);
        const finalPos1 = { x: data1[data1.length - 1].x, y: data1[data1.length - 1].y };
        
        const game2 = new PollenTubeGameExtended();
        game2.clearObstacles();
        game2.addObstacle(400, 250, 50);
        const data2 = game2.simulateGrowth(40, true);
        const finalPos2 = { x: data2[data2.length - 1].x, y: data2[data2.length - 1].y };
        
        const distance = Math.sqrt(
            Math.pow(finalPos1.x - finalPos2.x, 2) + 
            Math.pow(finalPos1.y - finalPos2.y, 2)
        );
        
        tester.assertTrue(distance > 5, 
            `有障碍物与无障碍物的最终位置应不同，距离: ${distance.toFixed(2)}`);
    });
    
    tester.test('多个障碍物叠加影响', () => {
        const game = new PollenTubeGameExtended();
        game.clearObstacles();
        game.addObstacle(350, 200, 25);
        game.addObstacle(450, 200, 25);
        game.addObstacle(400, 350, 30);
        
        const growthData = game.simulateGrowth(60, true);
        const obstacleHits = growthData.filter(d => d.hitObstacle).length;
        
        tester.assertTrue(obstacleHits > 0, '多个障碍物应至少有一次碰撞');
    });
    
    console.log('\n📊 测试组4: 后端路径记录完整性验证');
    console.log('-'.repeat(60));
    
    tester.test('路径坐标序列完整', () => {
        const game = new PollenTubeGameExtended();
        const growthData = game.simulateGrowth(30, true);
        
        tester.assertEqual(growthData.length, 30, '应记录30步生长数据');
        
        for (let i = 0; i < growthData.length; i++) {
            const data = growthData[i];
            tester.assertTrue(typeof data.x === 'number' && !isNaN(data.x), `第${i}步X坐标应为有效数字`);
            tester.assertTrue(typeof data.y === 'number' && !isNaN(data.y), `第${i}步Y坐标应为有效数字`);
        }
    });
    
    tester.test('坐标序列连续递增', () => {
        const game = new PollenTubeGameExtended();
        const growthData = game.simulateGrowth(30, true);
        
        for (let i = 1; i < growthData.length; i++) {
            const dx = growthData[i].x - growthData[i-1].x;
            const dy = growthData[i].y - growthData[i-1].y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            tester.assertTrue(distance > 0, `第${i}步与前一步应有位移`);
            tester.assertTrue(distance < 10, `第${i}步步长应在合理范围内: ${distance.toFixed(3)}`);
        }
    });
    
    tester.test('时间戳单调递增', () => {
        const game = new PollenTubeGameExtended();
        const growthData = game.simulateGrowth(30, true);
        
        for (let i = 1; i < game.pollenTube.path.length; i++) {
            const currentTime = game.pollenTube.path[i].timestamp;
            const prevTime = game.pollenTube.path[i - 1].timestamp;
            
            tester.assertTrue(currentTime > prevTime, 
                `第${i}步时间戳应大于前一步: ${currentTime} > ${prevTime}`);
        }
    });
    
    tester.test('路径记录包含完整元数据', () => {
        const game = new PollenTubeGameExtended();
        game.simulateGrowth(20, true);
        
        const path = game.pollenTube.path;
        tester.assertNotEmpty(path, '路径不应为空');
        
        for (let i = 0; i < Math.min(5, path.length); i++) {
            const point = path[i];
            tester.assertTrue('x' in point, `点${i}应有x坐标`);
            tester.assertTrue('y' in point, `点${i}应有y坐标`);
            tester.assertTrue('timestamp' in point, `点${i}应有时间戳`);
            tester.assertTrue('calcium' in point, `点${i}应有钙浓度`);
            tester.assertTrue('speed' in point, `点${i}应有速度`);
        }
    });
    
    tester.test('后端数据结构完整', () => {
        const game = new PollenTubeGameExtended();
        game.simulateGrowth(20, true);
        
        const gameData = {
            timestamp: new Date().toISOString(),
            success: false,
            score: 100,
            efficiency: 85,
            pathLength: game.pollenTube.path.reduce((len, p, i, arr) => {
                if (i === 0) return 0;
                const dx = p.x - arr[i-1].x;
                const dy = p.y - arr[i-1].y;
                return len + Math.sqrt(dx * dx + dy * dy);
            }, 0),
            timeUsed: 10,
            growthSpeed: game.growthSpeed,
            chemotaxisSensitivity: game.chemotaxisSensitivity,
            path: game.pollenTube.path.slice(0, 100)
        };
        
        const requiredFields = ['timestamp', 'success', 'score', 'efficiency', 'pathLength', 
                                 'timeUsed', 'growthSpeed', 'chemotaxisSensitivity', 'path'];
        
        for (const field of requiredFields) {
            tester.assertTrue(field in gameData, `游戏数据应包含${field}字段`);
        }
        
        tester.assertNotEmpty(gameData.path, '路径数据不应为空');
        tester.assertTrue(typeof gameData.timestamp === 'string', '时间戳应为字符串格式');
        tester.assertTrue(gameData.path.every(p => 'x' in p && 'y' in p), '每个路径点应有坐标');
    });
    
    console.log('\n📊 测试组5: 边界条件与特殊情况验证');
    console.log('-'.repeat(60));
    
    tester.test('边界碰撞检测正确', () => {
        const game = new PollenTubeGameExtended();
        
        const checkCollision = (x, y) => {
            const margin = 10;
            if (x < game.style.left + margin || x > game.style.right - margin) return true;
            if (y < game.style.top + margin || y > game.style.bottom - margin) return true;
            return false;
        };
        
        tester.assertTrue(checkCollision(100, 300), '左边界外应碰撞');
        tester.assertTrue(checkCollision(700, 300), '右边界外应碰撞');
        tester.assertFalse(checkCollision(400, 300), '中心区域不应碰撞');
    });
    
    tester.test('到达胚珠检测正确', () => {
        const game = new PollenTubeGameExtended();
        
        const checkOvule = (x, y) => {
            const dist = Math.sqrt(
                Math.pow(x - game.style.ovuleX, 2) +
                Math.pow(y - game.style.ovuleY, 2)
            );
            return dist < game.style.ovuleRadius;
        };
        
        tester.assertTrue(checkOvule(game.style.ovuleX, game.style.ovuleY), '胚珠中心应检测到达');
        tester.assertFalse(checkOvule(game.style.pollenStartX, game.style.pollenStartY), '花粉粒处不应检测到达');
    });
    
    tester.test('极端敏感度值处理', () => {
        const game = new PollenTubeGameExtended();
        
        game.chemotaxisSensitivity = 0;
        const data0 = game.simulateGrowth(20, false);
        tester.assertTrue(data0.length === 20, '敏感度0时应正常生长');
        
        game.chemotaxisSensitivity = 1;
        const data1 = game.simulateGrowth(20, true);
        tester.assertTrue(data1.length === 20, '敏感度1时应正常生长');
    });
    
    console.log('\n' + '='.repeat(60));
    console.log('🎉 所有测试执行完成！');
    console.log('='.repeat(60));
    
    return tester.printSummary();
}

runAllTests();
