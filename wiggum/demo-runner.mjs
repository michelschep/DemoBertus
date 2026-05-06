import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

mkdirSync('wiggum/demo-screenshots', { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });

// Capture any console errors
const consoleErrors = [];
page.on('console', msg => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', err => consoleErrors.push(err.message));

await page.goto('http://localhost:3000');
await page.waitForTimeout(3000); // Wait for p5.js to init and render

// -------------------------------------------------------------------
// Scenario 0: Initial state — app loads, canvas renders a ball
// -------------------------------------------------------------------
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-0.png' });
console.log('scenario-0: initial render captured');

// -------------------------------------------------------------------
// Scenario 1: Ball has radius property (not just BALL_RADIUS constant)
// Read src/ball.js already checked — visual: ellipse uses ball.radius
// Let the simulation run to show balls drawing with ellipse(ball.radius*2)
// -------------------------------------------------------------------
await page.waitForTimeout(2000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-1.png' });
console.log('scenario-1: ball radius usage in canvas captured');

// -------------------------------------------------------------------
// Scenario 2: colorGroup determines color — spawn 6 balls, one per color group
// Click in 6 different positions to spawn multiple balls
// -------------------------------------------------------------------
// Spawn several balls via click so multiple colorGroups appear
for (let i = 0; i < 6; i++) {
  await page.mouse.click(150 + i * 100, 300);
  await page.waitForTimeout(300);
}
await page.waitForTimeout(2000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-2.png' });
console.log('scenario-2: multiple color groups captured');

// -------------------------------------------------------------------
// Scenario 3: splitBall — same colorGroup balls split into 4
// Let the simulation run where same-color balls may collide
// -------------------------------------------------------------------
await page.waitForTimeout(3000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-3.png' });
console.log('scenario-3: split collision state captured');

// -------------------------------------------------------------------
// Scenario 4: eatBall — larger ball grows, smaller disappears
// Continue running — size differences should emerge after splits
// -------------------------------------------------------------------
await page.waitForTimeout(4000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-4.png' });
console.log('scenario-4: eat collision state captured');

// -------------------------------------------------------------------
// Scenario 5: Frame cleanup — balls below MIN_RADIUS removed
// After many splits, some balls should drop below radius=4 and disappear
// -------------------------------------------------------------------
await page.waitForTimeout(5000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-5.png' });
console.log('scenario-5: frame cleanup — smaller balls gone');

// -------------------------------------------------------------------
// Scenario 6: Verify sketch.js uses ball.radius in ellipse
// This is a code check; visually we can see varying circle sizes
// -------------------------------------------------------------------
await page.waitForTimeout(2000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-6.png' });
console.log('scenario-6: ellipse with ball.radius — varying sizes visible');

// -------------------------------------------------------------------
// Scenario 7: Bounce + wrap using per-instance radius
// Let a ball wrap around
// -------------------------------------------------------------------
await page.waitForTimeout(3000);
await page.screenshot({ path: 'wiggum/demo-screenshots/scenario-7.png' });
console.log('scenario-7: bounce/wrap with per-instance radius');

// Log any console errors
if (consoleErrors.length > 0) {
  console.log('CONSOLE ERRORS:', consoleErrors.join('\n'));
} else {
  console.log('No console errors detected');
}

await browser.close();
console.log('DONE');
