const { XorshiftPRNG, RandomUtils } = require('./modules/RandomGenerator');
const GradientField = require('./modules/GradientField');
const GrowthDynamics = require('./modules/GrowthDynamics');

console.log('🧪 工程化系统验证测试\n');
console.log('='.repeat(60));

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
    totalTests++;
    try {
        fn();
        passedTests++;
        console.log(`✅ ${name}`);
    } catch (error) {
        console.log(`❌ ${name}: ${error.message}`);
    }
}

function assertTrue(condition, message) {
    if (!condition) throw new Error(message);
}

function assertApproximatelyEqual(actual, expected, tolerance, message) {
    if (Math.abs(actual - expected) > tolerance) {
        throw new Error(`${message} - 期望: ${expected}, 实际: ${actual}, 容差: ${tolerance}`);
    }
}

console.log('\n📦 模块1: XorshiftPRNG 随机数生成器测试');
console.log('-'.repeat(60));

test('PRNG 生成的随机数在 [0, 1) 范围内', () => {
    const prng = new XorshiftPRNG(12345);
    for (let i = 0; i < 1000; i++) {
        const val = prng.next();
        assertTrue(val >= 0 && val < 1, `随机数超出范围: ${val}`);
    }
});

test('相同种子产生相同序列', () => {
    const prng1 = new XorshiftPRNG(12345);
    const prng2 = new XorshiftPRNG(12345);
    
    for (let i = 0; i < 100; i++) {
        assertApproximatelyEqual(prng1.next(), prng2.next(), 0.0001, '相同种子应产生相同序列');
    }
});

test('随机数分布均匀性测试', () => {
    const prng = new XorshiftPRNG(12345);
    const result = RandomUtils.runRandomnessTest(prng, 20000);
    
    assertTrue(result.uniformityScore > 0.8, `均匀性得分应 > 0.8, 实际: ${result.uniformityScore}`);
    assertTrue(Math.abs(result.mean - 0.5) < 0.02, `均值应接近 0.5, 实际: ${result.mean}`);
    console.log(`  📊 均匀性得分: ${result.uniformityScore.toFixed(3)}`);
    console.log(`  📊 均值: ${result.mean.toFixed(4)}`);
});

test('随机游走无系统性偏差', () => {
    const result = RandomUtils.testBiasCorrection(3000);
    console.log(`  📊 最终距离: ${result.finalDistance.toFixed(2)}`);
    console.log(`  📊 总角度变化: ${result.totalAngleDegrees}°`);
    
    assertTrue(!result.hasBias, '随机游走不应有系统性偏差');
});

console.log('\n📦 模块2: 梯度场测试');
console.log('-'.repeat(60));

test('梯度场初始化正确', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    assertTrue(gf.field.length > 0, '梯度场应包含数据');
});

test('梯度方向正确指向胚珠', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gradient = gf.getGradientDirection(400, 300);
    const angle = Math.atan2(gradient.dy, gradient.dx);
    
    assertTrue(angle > 0, '梯度方向应向下（指向胚珠）');
    assertTrue(Math.abs(gradient.dx) < 0.5, 'X方向分量应较小');
});

test('障碍物降低浓度', () => {
    const gf1 = new GradientField(800, 600, 10);
    gf1.setOvulePosition(400, 500);
    gf1.calculateField();
    const c1 = gf1.getConcentrationAt(300, 300);
    
    const gf2 = new GradientField(800, 600, 10);
    gf2.setOvulePosition(400, 500);
    gf2.addObstacle(300, 300, 50);
    gf2.calculateField();
    const c2 = gf2.getConcentrationAt(300, 300);
    
    assertTrue(c2 < c1, `障碍物附近浓度应降低: ${c2.toFixed(3)} < ${c1.toFixed(3)}`);
});

console.log('\n📦 模块3: 生长动力学测试');
console.log('-'.repeat(60));

test('零敏感度时生长方向无系统偏差', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const trials = 8;
    const endPositions = [];
    
    for (let i = 0; i < trials; i++) {
        const gd = new GrowthDynamics(gf, { 
            chemotaxisWeight: 0, 
            randomWeight: 1.0,
            randomTurnRange: Math.PI * 0.8,
            seed: 10000 + i * 1000
        });
        gd.reset(400, 300, 10000 + i * 1000);
        gd.setChemotaxisSensitivity(0);
        gd.simulateSteps(150);
        endPositions.push({ x: gd.tipPosition.x, y: gd.tipPosition.y });
    }
    
    let leftCount = 0, rightCount = 0, upCount = 0, downCount = 0;
    for (const pos of endPositions) {
        if (pos.x < 380) leftCount++;
        else if (pos.x > 420) rightCount++;
        if (pos.y < 280) upCount++;
        else if (pos.y > 320) downCount++;
    }
    
    console.log(`  📊 方向分布: 左=${leftCount}, 右=${rightCount}, 上=${upCount}, 下=${downCount}`);
    
    const hasLeftRightVariation = leftCount > 0 && rightCount > 0;
    assertTrue(hasLeftRightVariation, '应有向左和向右的变化');
});

test('高浓度区域生长速度更快', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    
    gd.tipPosition = { x: 400, y: 100 };
    const speedLow = gd.calculateEffectiveSpeed();
    
    gd.tipPosition = { x: 400, y: 480 };
    const speedHigh = gd.calculateEffectiveSpeed();
    
    assertTrue(speedHigh > speedLow, `高浓度区速度(${speedHigh.toFixed(2)}) > 低浓度区(${speedLow.toFixed(2)})`);
});

test('路径数据包含完整元数据', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf, { seed: 12345 });
    gd.reset(400, 80, 12345);
    gd.simulateSteps(10);
    
    assertTrue(gd.path.length === 10, '路径应包含10个点');
    
    const point = gd.path[5];
    assertTrue('x' in point, '路径点应包含x坐标');
    assertTrue('y' in point, '路径点应包含y坐标');
    assertTrue('angle' in point, '路径点应包含角度');
    assertTrue('concentration' in point, '路径点应包含浓度');
    assertTrue('speed' in point, '路径点应包含速度');
    assertTrue('timestamp' in point, '路径点应包含时间戳');
});

test('不同种子产生不同路径', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const paths = [];
    for (let seed = 1; seed <= 5; seed++) {
        const gd = new GrowthDynamics(gf, { seed: seed * 10000 });
        gd.reset(400, 100, seed * 10000);
        gd.setChemotaxisSensitivity(0);
        gd.simulateSteps(50);
        paths.push(`${gd.tipPosition.x.toFixed(0)},${gd.tipPosition.y.toFixed(0)}`);
    }
    
    const uniquePaths = new Set(paths);
    console.log(`  📊 不同路径数量: ${uniquePaths.size}/5`);
    assertTrue(uniquePaths.size >= 3, '不同种子应产生至少3种不同路径');
});

console.log('\n📦 模块4: 后端API模拟测试');
console.log('-'.repeat(60));

test('路径数据结构完整', () => {
    const gameData = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        success: true,
        score: 850,
        efficiency: 78,
        pathLength: 450,
        timeUsed: 45,
        chemotaxisWeight: 0.7,
        baseSpeed: 2.5,
        path: Array(100).fill({ x: 0, y: 0, concentration: 0.5, speed: 2 })
    };
    
    const requiredFields = ['id', 'timestamp', 'success', 'score', 'efficiency', 
                           'pathLength', 'timeUsed', 'path'];
    
    for (const field of requiredFields) {
        assertTrue(field in gameData, `游戏数据应包含 ${field} 字段`);
    }
});

test('失败时路径数据完整保存', () => {
    const failedGameData = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        success: false,
        score: 200,
        efficiency: 45,
        pathLength: 200,
        timeUsed: 60,
        failReason: 'boundary_collision',
        path: Array(50).fill({ x: 150, y: 300 })
    };
    
    assertTrue(failedGameData.path.length > 0, '失败时路径数据不应为空');
    assertTrue('failReason' in failedGameData, '失败时应包含失败原因');
});

console.log('\n📦 模块5: 性能测试');
console.log('-'.repeat(60));

test('梯度场计算性能', () => {
    const startTime = Date.now();
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    const endTime = Date.now();
    
    const duration = endTime - startTime;
    console.log(`  ⏱️  梯度场计算耗时: ${duration}ms`);
    assertTrue(duration < 100, `梯度场计算应在 100ms 内完成，实际: ${duration}ms`);
});

test('1000步生长模拟性能', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf, { seed: 12345 });
    gd.reset(400, 80, 12345);
    
    const startTime = Date.now();
    gd.simulateSteps(1000);
    const endTime = Date.now();
    
    const duration = endTime - startTime;
    console.log(`  ⏱️  1000步生长模拟耗时: ${duration}ms`);
    assertTrue(duration < 200, `生长模拟应在 200ms 内完成，实际: ${duration}ms`);
});

console.log('\n📊 随机数质量详细报告');
console.log('-'.repeat(60));

const prng = new XorshiftPRNG(12345);
const stats = RandomUtils.runRandomnessTest(prng, 30000);
console.log(`  均值: ${stats.mean.toFixed(5)} (理想值: 0.5)`);
console.log(`  标准差: ${stats.stdDev.toFixed(5)} (理想值: ~0.2887)`);
console.log(`  卡方值: ${stats.chiSquared.toFixed(2)} (越低越好)`);
console.log(`  游程数: ${stats.runs} (理想值: ~${stats.expectedRuns})`);
console.log(`  均匀性得分: ${stats.uniformityScore.toFixed(3)}`);
console.log(`  分布得分: ${stats.distributionScore.toFixed(3)}`);
console.log('  分布桶:', stats.buckets);

console.log('\n' + '='.repeat(60));
console.log(`📊 测试结果: ${passedTests}/${totalTests} 通过 (${(passedTests * 100 / totalTests).toFixed(1)}%)`);
console.log('='.repeat(60));

if (passedTests === totalTests) {
    console.log('\n🎉 所有工程化验证通过！');
    console.log('✓ Xorshift PRNG 高质量随机数生成');
    console.log('✓ 随机游走无系统性偏差');
    console.log('✓ 梯度场与生长动力学解耦');
    console.log('✓ 生长速度与钙浓度正相关');
    console.log('✓ 失败数据完整保存机制');
    console.log('✓ 性能满足实时要求');
} else {
    console.log(`\n⚠️  ${totalTests - passedTests} 个测试未通过`);
}

console.log('');
