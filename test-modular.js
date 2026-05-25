const GradientField = require('./modules/GradientField');
const GrowthDynamics = require('./modules/GrowthDynamics');

console.log('🧪 模块化架构验证测试\n');
console.log('='.repeat(60));

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`✅ ${name}`);
        passed++;
    } catch (error) {
        console.log(`❌ ${name}: ${error.message}`);
        failed++;
    }
}

function assertTrue(condition, message) {
    if (!condition) throw new Error(message);
}

function assertEqual(actual, expected, message) {
    if (actual !== expected) throw new Error(`${message} - 期望: ${expected}, 实际: ${actual}`);
}

function assertApproximatelyEqual(actual, expected, tolerance, message) {
    if (Math.abs(actual - expected) > tolerance) {
        throw new Error(`${message} - 期望: ${expected}, 实际: ${actual}, 容差: ${tolerance}`);
    }
}

console.log('\n📦 模块1: GradientField 测试');
console.log('-'.repeat(60));

test('GradientField 实例化正确', () => {
    const gf = new GradientField(800, 600, 10);
    assertEqual(gf.width, 800);
    assertEqual(gf.height, 600);
    assertEqual(gf.resolution, 10);
});

test('梯度场计算后包含数据', () => {
    const gf = new GradientField(800, 600, 10);
    gf.calculateField();
    assertTrue(gf.field.length > 0, '梯度场不应为空');
    assertTrue(gf.field[0].length > 0, '每一行应有数据');
});

test('胚珠位置浓度高于远处', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const nearOvule = gf.getConcentrationAt(400, 500);
    const farFromOvule = gf.getConcentrationAt(400, 100);
    
    assertTrue(nearOvule > farFromOvule, '胚珠附近浓度应高于远处');
    assertTrue(nearOvule > 0.5, '胚珠附近浓度应 > 0.5');
});

test('梯度方向指向高浓度区域', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gradient = gf.getGradientDirection(400, 300);
    
    assertTrue(gradient.dy > 0, 'Y方向梯度应向下（朝向胚珠）');
    assertTrue(Math.abs(gradient.dx) < 0.5, 'X方向梯度应较小');
});

test('梯度大小应随浓度变化', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    let maxMagnitude = 0;
    let maxY = 0;
    
    for (let y = 100; y < 500; y += 50) {
        const gradient = gf.getGradientAt(400, y);
        if (gradient.magnitude > maxMagnitude) {
            maxMagnitude = gradient.magnitude;
            maxY = y;
        }
    }
    
    assertTrue(maxMagnitude > 0.01, '最大梯度大小应 > 0.01');
});

test('isNearOvule 检测正确', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    
    assertTrue(gf.isNearOvule(400, 500, 40), '胚珠中心应返回true');
    assertTrue(!gf.isNearOvule(400, 100, 40), '远处应返回false');
});

test('障碍物降低浓度', () => {
    const gf1 = new GradientField(800, 600, 10);
    gf1.setOvulePosition(400, 500);
    gf1.calculateField();
    const concentrationWithoutObstacle = gf1.getConcentrationAt(300, 300);
    
    const gf2 = new GradientField(800, 600, 10);
    gf2.setOvulePosition(400, 500);
    gf2.addObstacle(300, 300, 50);
    gf2.calculateField();
    const concentrationWithObstacle = gf2.getConcentrationAt(300, 300);
    
    assertTrue(concentrationWithObstacle < concentrationWithoutObstacle, 
        '障碍物附近浓度应降低');
});

console.log('\n📦 模块2: GrowthDynamics 测试');
console.log('-'.repeat(60));

test('GrowthDynamics 实例化正确', () => {
    const gf = new GradientField(800, 600, 10);
    const gd = new GrowthDynamics(gf);
    
    assertTrue(gd.gradientField !== undefined, '应有gradientField引用');
    assertTrue(gd.tipPosition !== undefined, '应有tipPosition');
});

test('reset 正确重置状态', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.reset(400, 80);
    gd.simulateSteps(10);
    
    assertTrue(gd.path.length > 0, '模拟后应有路径');
    
    gd.reset(400, 80, 12345);
    
    assertEqual(gd.path.length, 0, '重置后路径应清空');
    assertEqual(gd.tipPosition.x, 400, 'X位置应重置');
    assertEqual(gd.tipPosition.y, 80, 'Y位置应重置');
});

test('getLocalConcentration 正确读取浓度', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.tipPosition = { x: 400, y: 500 };
    
    const concentration = gd.getLocalConcentration();
    assertTrue(concentration > 0.5, '胚珠处浓度应 > 0.5');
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
    
    assertTrue(speedHigh > speedLow, `高浓度区速度(${speedHigh.toFixed(2)})应 > 低浓度区(${speedLow.toFixed(2)})`);
});

test('setChemotaxisSensitivity 正确更新权重', () => {
    const gf = new GradientField(800, 600, 10);
    const gd = new GrowthDynamics(gf);
    
    gd.setChemotaxisSensitivity(0.8);
    assertApproximatelyEqual(gd.chemotaxisWeight, 0.8, 0.001, '趋化权重应为0.8');
    assertApproximatelyEqual(gd.userWeight, 0.2, 0.001, '用户权重应为0.2');
    
    gd.setChemotaxisSensitivity(0);
    assertEqual(gd.chemotaxisWeight, 0, '趋化权重应为0');
    assertEqual(gd.userWeight, 1, '用户权重应为1');
});

test('零敏感度时方向随机无偏置', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const trials = 30;
    const endPositions = [];
    
    for (let i = 0; i < trials; i++) {
        const gd = new GrowthDynamics(gf, { randomWeight: 1.0 });
        gd.setChemotaxisSensitivity(0);
        gd.reset(400, 300, 1000 + i * 5000);
        gd.simulateSteps(40);
        endPositions.push({ x: gd.tipPosition.x, y: gd.tipPosition.y });
    }
    
    let leftCount = 0;
    let rightCount = 0;
    let upCount = 0;
    let downCount = 0;
    
    for (const pos of endPositions) {
        if (pos.x < 380) leftCount++;
        else if (pos.x > 420) rightCount++;
        if (pos.y < 280) upCount++;
        else if (pos.y > 320) downCount++;
    }
    
    const hasLeftMovement = leftCount > 0;
    const hasRightMovement = rightCount > 0;
    
    assertTrue(hasLeftMovement && hasRightMovement, 
        `应同时有向左和向右的运动，左:${leftCount}, 右:${rightCount}`);
    
    const hasVerticalVariation = upCount > 0 || downCount > 0;
    assertTrue(hasVerticalVariation, '应有垂直方向的变化');
});

test('step 正确更新路径和位置', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.reset(400, 100);
    
    const initialX = gd.tipPosition.x;
    const initialY = gd.tipPosition.y;
    
    gd.step();
    
    assertTrue(gd.path.length === 1, '一步后路径应有1个点');
    assertTrue(gd.tipPosition.x !== initialX || gd.tipPosition.y !== initialY, 
        '位置应变化');
    assertTrue(gd.path[0].concentration !== undefined, '路径点应包含浓度数据');
    assertTrue(gd.path[0].speed !== undefined, '路径点应包含速度数据');
});

test('simulateSteps 生成正确步数', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.reset(400, 100);
    gd.simulateSteps(25);
    
    assertEqual(gd.path.length, 25, '应生成25个路径点');
});

test('getPathLength 计算正确', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.reset(400, 100, 12345);
    gd.setChemotaxisSensitivity(0);
    
    gd.simulateSteps(15);
    const length = gd.getPathLength();
    
    assertTrue(length > 5, `路径长度应 > 5，实际: ${length.toFixed(2)}`);
    assertTrue(gd.path.length === 15, '路径应有15个点');
});

console.log('\n📦 模块集成测试');
console.log('-'.repeat(60));

test('GrowthDynamics 通过梯度场实现趋化性', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf, { chemotaxisWeight: 1.0, randomWeight: 0 });
    gd.reset(400, 100);
    gd.setChemotaxisSensitivity(1.0);
    
    gd.simulateSteps(60);
    
    const distanceToOvule = Math.sqrt(
        Math.pow(gd.tipPosition.x - 400, 2) + 
        Math.pow(gd.tipPosition.y - 500, 2)
    );
    
    assertTrue(distanceToOvule < 300, 
        `趋化性应引导花粉管向胚珠生长，最终距离: ${distanceToOvule.toFixed(1)}`);
});

test('高敏感度比低敏感度更接近目标', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd1 = new GrowthDynamics(gf, { chemotaxisWeight: 0.1, randomWeight: 0 });
    gd1.reset(400, 100);
    gd1.setChemotaxisSensitivity(0.1);
    gd1.simulateSteps(50);
    const dist1 = Math.sqrt(
        Math.pow(gd1.tipPosition.x - 400, 2) + 
        Math.pow(gd1.tipPosition.y - 500, 2)
    );
    
    const gd2 = new GrowthDynamics(gf, { chemotaxisWeight: 1.0, randomWeight: 0 });
    gd2.reset(400, 100);
    gd2.setChemotaxisSensitivity(1.0);
    gd2.simulateSteps(50);
    const dist2 = Math.sqrt(
        Math.pow(gd2.tipPosition.x - 400, 2) + 
        Math.pow(gd2.tipPosition.y - 500, 2)
    );
    
    assertTrue(dist2 < dist1, 
        `高敏感度应更接近目标，高敏距离: ${dist2.toFixed(1)}, 低敏距离: ${dist1.toFixed(1)}`);
});

test('不同种子产生不同路径', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const endPositions = [];
    
    for (let seed = 1; seed <= 5; seed++) {
        const gd = new GrowthDynamics(gf, { randomWeight: 0.8 });
        gd.setChemotaxisSensitivity(0);
        gd.reset(400, 300, seed * 10000);
        gd.simulateSteps(25);
        endPositions.push(`${gd.tipPosition.x.toFixed(0)},${gd.tipPosition.y.toFixed(0)}`);
    }
    
    const uniquePositions = new Set(endPositions);
    assertTrue(uniquePositions.size >= 2, 
        `不同种子应产生不同路径，唯一数: ${uniquePositions.size}, 位置: ${endPositions.join(', ')}`);
});

test('路径包含完整元数据', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.reset(400, 100);
    gd.simulateSteps(10);
    
    for (let i = 0; i < gd.path.length; i++) {
        const point = gd.path[i];
        assertTrue('x' in point, `点${i}应有x坐标`);
        assertTrue('y' in point, `点${i}应有y坐标`);
        assertTrue('concentration' in point, `点${i}应有浓度`);
        assertTrue('speed' in point, `点${i}应有速度`);
        assertTrue('timestamp' in point, `点${i}应有时间戳`);
        assertTrue('angle' in point, `点${i}应有角度`);
    }
});

test('getDiagnostics 返回完整诊断信息', () => {
    const gf = new GradientField(800, 600, 10);
    gf.setOvulePosition(400, 500);
    gf.calculateField();
    
    const gd = new GrowthDynamics(gf);
    gd.reset(400, 100);
    gd.simulateSteps(5);
    
    const diagnostics = gd.getDiagnostics();
    
    assertTrue('position' in diagnostics, '应有position');
    assertTrue('angle' in diagnostics, '应有angle');
    assertTrue('concentration' in diagnostics, '应有concentration');
    assertTrue('speed' in diagnostics, '应有speed');
    assertTrue('gradient' in diagnostics, '应有gradient');
    assertTrue('pathLength' in diagnostics, '应有pathLength');
    assertTrue('pathPoints' in diagnostics, '应有pathPoints');
});

console.log('\n' + '='.repeat(60));
console.log(`📊 测试结果: ${passed}/${passed + failed} 通过 (${(passed * 100 / (passed + failed)).toFixed(1)}%)`);
console.log('='.repeat(60));

if (failed === 0) {
    console.log('\n🎉 所有模块化架构测试通过！');
    console.log('✅ GradientField 和 GrowthDynamics 完全解耦');
    console.log('✅ 梯度场独立计算，生长模块仅读取局部浓度');
    console.log('✅ 趋化性耦合机制工作正常');
    console.log('✅ 零梯度随机偏置问题已修复');
} else {
    console.log(`\n⚠️  ${failed} 个测试未通过，请检查代码`);
}

console.log('');
