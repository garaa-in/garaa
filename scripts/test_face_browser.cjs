const {chromium} = require("playwright-core");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1227,height:670}});
    page.setDefaultTimeout(30000);
    await page.route("**/*", route => route.request().url().startsWith("http://localhost:5173/") ? route.continue() : route.abort());
    await page.addInitScript(() => {
      let denied = true;
      navigator.mediaDevices.getUserMedia = async () => {
        if (denied) {
          denied = false;
          throw new DOMException("Permission denied","NotAllowedError");
        }
        const img = new Image();
        img.src = "/camera.jpg";
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 480;
        function draw() {
          canvas.getContext("2d").drawImage(img,0,0,480,480);
        }
        draw();
        setInterval(draw,100);
        window.testCamera = canvas.captureStream(10);
        return window.testCamera;
      };
    });
    await page.goto("http://localhost:5173");
    const click = name => page.getByRole("button",{name,exact:true}).first().click();
    await click(/start verification/i);
    await click("Identity Check");
    await page.locator('input[type=file][accept="image/png,image/jpeg"]').setInputFiles("fixtures/obama2.jpg");
    await click("Start camera");
    await page.getByText(/Allow camera access/).waitFor();
    await click("Recapture");
    await page.locator(".bio-feed.mirror svg").waitFor();
    await click("Compare now");
    await page.getByText("MATCH",{exact:true}).waitFor();
    await page.getByText("Incomplete",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.testCamera.active),false);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.querySelector(".bio-console").getBoundingClientRect().right<=innerWidth));
  } finally {
    await browser.close();
  }
})().catch(error=>{
  console.error("::error::"+error.message.slice(0,240).replaceAll("\n"," "));
  process.exitCode=1;
});
