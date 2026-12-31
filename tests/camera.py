"""Synthetic camera tests. No access to host recording devices."""
from playwright.sync_api import expect

SIZES = [(240, 400), (280, 568), (291, 657), (320, 568), (375, 667), (390, 844), (414, 896), (430, 932),
         (751, 854), (768, 1024), (568, 320), (844, 390), (932, 430),
         (1024, 768), (1280, 720), (1440, 900), (1920, 1080)]

MEDIA = """(() => {
  const media = navigator.mediaDevices
  window.devices = ['FaceTime', 'External', 'Virtual']
  window.tracks = []
  window.requests = []
  window.revoked = []
  const revoke = URL.revokeObjectURL.bind(URL)
  URL.revokeObjectURL = url => { revoked.push(url); revoke(url) }
  media.enumerateDevices = async () => devices.map(deviceId =>
    ({ deviceId, label: deviceId, kind: 'videoinput' }))
  media.getUserMedia = async opts => {
    requests.push(opts)
    if (opts.audio !== false) throw Error("Unexpected microphone access")
    if (window.failure) throw new DOMException("Test", failure)
    const id = opts.video.deviceId?.exact || devices[0]
    const c = document.createElement('canvas')
    c.width = window.portraitStream ? 360 : 640
    c.height = window.portraitStream ? 640 : 480
    const ctx = c.getContext('2d')
    function render() {
      // Encode source x in red and y in green. The blue marker identifies the left side.
      for (let x = 0; x < 640; x += 4) {
        ctx.fillStyle = 'rgb(' + Math.floor(x/3) + ', 0, ' + (x < 320 ? 200 : 0) + ')'
        ctx.fillRect(x,0,4,c.height)
      }
      ctx.globalCompositeOperation = 'lighter'
      for (let y = 0; y < c.height; y += 4) {
        ctx.fillStyle = 'rgb(0,' + Math.floor(y/2) + ',0)'
        ctx.fillRect(0,y,640,4)
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    render()
    const stream = c.captureStream(10)
    const t = stream.getVideoTracks()[0]
    tracks.push(t)
    t.getSettings = () => ({ deviceId: id })
    t.applyConstraints = async opts => { window.applied = opts }
    const timer = setInterval(() => t.readyState === 'ended' ? clearInterval(timer) : render(),100)
    if (window.hold) {
      window.hold = false
      await new Promise(resolve => window.resumeCamera = resolve)
    }
    return stream
  }
})()"""


def button(p, name):
    return p.get_by_role("button", name=name, exact=True)


def start(p, url):
    p.add_init_script(MEDIA)
    p.goto(url + "/?app=camera")
    button(p, "Turn on camera").wait_for()
    assert p.evaluate("requests.length") == 0


def camera_lifecycle(p, url):
    start(p, url)
    capture = button(p, "Capture")
    for i, (error, message) in enumerate([
        ("NotAllowedError", "Camera blocked"), ("NotFoundError", "No camera detected"),
        ("NotReadableError", "Camera unavailable"), ("UnknownError", "Camera initialization failed")
    ]):
        p.evaluate("name => window.failure = name", error)
        button(p, "Try again" if i else "Turn on camera").tap()
        expect(p.locator(".xp-cam__nosignal")).to_have_text(message)
        expect(capture).to_be_disabled()
    p.evaluate("failure=null; devices=['FaceTime']")
    button(p, "Try again").tap()
    expect(capture).to_be_enabled()
    expect(button(p, "No other cameras")).to_be_disabled()
    p.get_by_label("Preferred resolution").select_option("1080")
    p.wait_for_function("window.applied?.height.ideal === 1080")
    assert p.evaluate("tracks.length") == 1
    p.evaluate("devices.push('External','Virtual'); navigator.mediaDevices.dispatchEvent(new Event('devicechange'))")
    select = p.get_by_label("Switch camera", exact=True)
    p.evaluate("failure='NotReadableError'")
    select.select_option("External")
    expect(p.locator(".xp-cam__toolbar [role=alert]")).to_contain_text("unavailable")
    expect(capture).to_be_enabled()
    p.evaluate("failure=null; window.hold=true")
    select.select_option("External")
    p.wait_for_function("!!window.resumeCamera")
    expect(capture).to_be_disabled()
    select.select_option("Virtual")
    p.wait_for_function("document.querySelector('video').srcObject.getTracks()[0] === tracks[2]")
    p.evaluate("resumeCamera()")
    p.wait_for_function("tracks.slice(0,2).every(t=>t.readyState==='ended')")
    expect(capture).to_be_enabled()
    p.get_by_label("Capture timer").select_option("5")
    capture.tap()
    select.select_option("External")
    expect(p.locator(".xp-countdown")).to_have_count(0)
    expect(capture).to_be_enabled()
    button(p, "Paint mode").tap()
    p.evaluate("tracks[3].dispatchEvent(new Event('ended'))")
    expect(p.get_by_text("Camera disconnected", exact=True)).to_be_visible()
    expect(capture).to_be_disabled()
    p.evaluate("window.hold=true")
    button(p, "Try again").tap()
    p.wait_for_function("tracks.length===5")
    button(p, "Close Camera").tap()
    p.evaluate("resumeCamera()")
    p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
    assert p.evaluate("requests.every(r=>r.audio===false)")
    p.close()
    print("Camera permission, device changes, switch races and cleanup passed", flush=True)


def photo_tests(p, url):
    start(p, url)
    button(p, "Turn on camera").click()
    capture = button(p, "Capture")
    expect(capture).to_be_enabled()
    timer = p.get_by_label("Capture timer")
    timer.select_option("10")
    capture.click()
    button(p, "Minimize Camera").click()
    p.locator(".xp-task").click()
    expect(p.locator(".xp-countdown")).to_have_count(0)
    button(p, "Turn on camera").click()
    timer.select_option("3")
    capture.click()
    expect(p.locator(".xp-countdown")).to_have_text("3")
    button(p, "Cancel timer").click()
    capture.click()
    button(p, "Turn off camera").click()
    expect(p.locator(".xp-countdown")).to_have_count(0)
    button(p, "Turn on camera").click()
    capture.click()
    p.wait_for_timeout(3200)
    shots = p.locator(".xp-cam__shot")
    expect(shots).to_have_count(1)
    timer.select_option("0")
    for i in range(12):
        capture.click()
        expect(capture).to_be_enabled()
    expect(shots).to_have_count(12)
    links = shots.locator("a")
    names = links.evaluate_all("els=>els.map(e=>e.download)")
    assert names == [f"capture-{i}.png" for i in range(13, 1, -1)]
    assert p.evaluate("revoked.length===1")
    assert links.first.evaluate("""async a=>{
      const bytes=async el=>new Uint8Array(await (await fetch(el.href)).arrayBuffer())
      const x=await bytes(a), y=await bytes(document.querySelectorAll('.xp-cam__shot a')[1])
      return x.length===y.length && x.every((b,i)=>b===y[i])
    }""")
    shots.first.locator(".xp-photo-open").click()
    dialog = p.get_by_role("dialog")
    expect(dialog).to_contain_text("Photo 13")
    button(p, "Next").click()
    expect(dialog).to_contain_text("Photo 12")
    button(p, "Previous").click()
    dialog.get_by_text("Delete").click()
    expect(dialog).to_contain_text("Photo 12")
    button(p, "Close preview").click()
    expect(shots).to_have_count(11)
    expect(links.first).to_have_attribute("download", names[1])
    button(p, "Minimize Camera").click()
    p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
    p.locator(".xp-task").click()
    expect(capture).to_be_disabled()
    expect(shots).to_have_count(11)
    button(p, "Close Camera").click()
    p.wait_for_function("revoked.length===13")
    p.close()
    print("Countdown, gallery duplicate identity, capacity and cleanup passed", flush=True)


LAYOUT = """() => {
  const app=document.querySelector('.xp-paint')
  const c=app.querySelector('.xp-paint__draw')
  const drag=app.querySelector('.xp-caption-drag')
  const box=c.getBoundingClientRect(), bar=drag?.getBoundingClientRect()
  const scale=Math.min(devicePixelRatio,Math.sqrt(12000000/(box.width*box.height)))
  const fonts=app.querySelector('.xp-paint__fonts')
  const f=fonts?.getBoundingClientRect()
  if (!f || f.left<box.left || f.right>box.right || f.top<box.top || f.bottom>box.bottom ||
      fonts.scrollWidth>fonts.clientWidth || bar?.height>box.height*.35 ||
      (bar && bar.top<f.bottom && bar.bottom>f.top) ||
      [...app.querySelectorAll('.xp-paint__size')].some(b=>b.offsetWidth<24) ||
      document.documentElement.scrollWidth>innerWidth || app.scrollWidth>app.clientWidth ||
      box.width < 160 || box.height < 190 || !bar || bar.top<box.top-.1 || bar.bottom>box.bottom+.1 ||
      Math.abs(c.width-box.width*scale)>1 || Math.abs(c.height-box.height*scale)>1)
    return [app.clientWidth,app.scrollWidth,box,bar,c.width,c.height]
  return null
}"""


def camera_sizes(browser, url, dpr):
    p = browser.new_page(viewport={"width": 280, "height": 568}, device_scale_factor=dpr,
                         has_touch=True, reduced_motion="reduce")
    p.set_default_timeout(6000)
    start(p, url)
    button(p, "Turn on camera").tap()
    expect(button(p, "Capture")).to_be_enabled()
    button(p, "Paint mode").tap()
    button(p, "Text").tap()
    p.get_by_label("Caption", exact=True).fill("Hello 👋🏽\n" + "字" * 120)
    p.get_by_label("Font size").select_option("72")
    for w, h in SIZES:
        p.set_viewport_size(dict(width=w, height=h))
        p.wait_for_function("() => {const c=document.querySelector('.xp-paint__draw');"
                            "const b=c.getBoundingClientRect();"
                            "const d=Math.min(devicePixelRatio,Math.sqrt(12000000/(b.width*b.height)));"
                            "return c.closest('.xp-win').offsetWidth===innerWidth && c.width===Math.round(b.width*d) && c.height===Math.round(b.height*d)}")
        issue = p.evaluate(LAYOUT)
        assert issue is None, (w, h, dpr, issue)
    if dpr == 3:
        button(p, "Fill With Color").tap()
        c = p.locator(".xp-paint__draw")
        c.tap()
        assert c.evaluate("c=>c.getContext('2d').getImageData(c.width-1,c.height-1,1,1).data[3]") == 255
    p.close()
    print("Camera and Paint layout passed", len(SIZES), "sizes at DPR", dpr, flush=True)


def parity(p, url):
    start(p, url)
    button(p, "Turn on camera").click()
    capture = button(p, "Capture")
    expect(capture).to_be_enabled()
    button(p, "Paint mode").click()
    canvas = p.locator(".xp-paint__draw")
    shots = p.locator(".xp-cam__shot img")

    def sample(mirror, zoom, art=False):
        n = shots.count()
        video = p.locator("video")
        w, h = video.evaluate("v=>[v.parentElement.getBoundingClientRect().width,v.parentElement.getBoundingClientRect().height]")
        ratio = min(640 / w, 480 / h)
        capture.click()
        expect(shots).to_have_count(n + 1)
        width, height, points = shots.first.evaluate("""async img=>{
          await img.decode()
          const c=document.createElement('canvas')
          const w=c.width=img.naturalWidth, h=c.height=img.naturalHeight
          const ctx=c.getContext('2d')
          ctx.drawImage(img,0,0)
          const pixel=(x,y)=>Array.from(ctx.getImageData(x*w,y*h,1,1).data)
          return [w,h,[pixel(.2,.25),pixel(.8,.4),pixel(.5,.5), pixel(.2,.74)]]
        }""")
        assert abs(width-w*ratio)<=.51 and abs(height-h*ratio)<=.51
        for (x, y), pixel in zip([(.2, .25), (.8, .4)], points):
            sx = 320 + (x-.5)*width/zoom*(-1 if mirror else 1)
            sy = 240 + (y-.5)*height/zoom
            expected = [sx/3, sy/2, 200 if sx < 320 else 0]
            assert all(abs(a-b)<9 for a,b in zip(pixel,expected)), (pixel,expected)
        if art:
            assert points[2][0]>220 and points[2][1]<45, points
            assert points[3][2]<110, points
        else:
            assert points[2][0]<145 and (mirror or points[3][2]>175), points

    button(p, "Toggle mirror").click()
    sample(False, 1)
    button(p, "Toggle mirror").click()
    button(p, "Magnifier").click()
    sample(True, 1.5)
    canvas.click()
    sample(True, 2)
    button(p, "Reset zoom").click()
    button(p, "Brush").click()
    button(p, "Use #ED1C24 as foreground color").click()
    canvas.click()
    button(p, "Text").click()
    field = p.get_by_label("Caption", exact=True)
    field.fill("Hai ChatGPT!!!\nSecond line")
    p.get_by_label("Font", exact=True).select_option("Courier New")
    p.get_by_label("Font size").select_option("24")
    button(p, "Bold").click()
    button(p, "Italic").click()
    drag = p.locator(".xp-caption-drag")
    assert drag.bounding_box()["height"] > 70
    box = drag.bounding_box()
    p.mouse.move(box["x"]+20, box["y"]+15)
    p.mouse.down()
    p.mouse.move(box["x"]+20, 0, steps=5)
    p.mouse.up()
    assert abs(drag.bounding_box()["y"] - canvas.bounding_box()["y"]) < 1
    slider = p.get_by_label("Caption position")
    slider.press("ArrowDown")
    button(p, "Reset position").click()
    expect(slider).to_have_value("74")
    button(p, "Brush").click()
    sample(True, 1, True)
    button(p, "Camera mode").click()
    button(p, "Toggle mirror").click()
    sample(False, 1)
    button(p, "Paint mode").click()
    button(p, "Text").click()
    expect(field).to_have_value("Hai ChatGPT!!!\nSecond line")
    button(p, "Clear drawing").click()
    button(p, "Text").click()
    expect(field).not_to_have_value("")
    button(p, "Clear caption").click()
    expect(field).to_have_value("")
    p.close()
    print("Asymmetric crop, zoom, mirror, Paint and plain Camera PNGs passed", flush=True)


def paint_history(p, url):
    start(p, url)
    button(p, "Turn on camera").click()
    expect(button(p, "Capture")).to_be_enabled()
    button(p, "Paint mode").click()
    canvas = p.locator(".xp-paint__draw")

    def center():
        return canvas.evaluate("""c=>Array.from(c.getContext('2d')
          .getImageData(c.width/2,c.height/2,1,1).data)""")

    canvas.click()
    assert center()[3] > 100
    button(p, "Undo").click()
    assert center()[3] == 0
    button(p, "Brush").click()
    canvas.dblclick()
    expect(button(p, "Toggle mirror")).to_have_attribute("aria-pressed", "true")
    expect(button(p, "Redo")).to_be_disabled()
    button(p, "Clear drawing").click()
    p.keyboard.press("Control+z")
    assert center()[3] == 255
    p.keyboard.press("Control+Shift+z")
    assert center()[3] == 0
    button(p, "Foreground").click()
    button(p, "Use #ED1C24 as background color").click()
    p.get_by_text("Fill shapes with background").click()
    button(p, "Rectangle").click()
    r = canvas.bounding_box()
    x, y = r["x"] + r["width"]/2, r["y"] + r["height"]/2
    p.mouse.move(x-40, y-40)
    p.mouse.down()
    p.mouse.move(x+40, y+40)
    canvas.dispatch_event("pointercancel", {"pointerId": 1})
    p.mouse.up()
    assert center()[3] == 0
    p.mouse.move(x-40, y-40)
    p.mouse.down()
    p.mouse.move(x+40, y+40)
    p.mouse.up()
    red = [237,28,36,255]
    assert center() == red
    button(p, "Eraser").click()
    canvas.click()
    assert center()[3] == 0
    p.keyboard.press("Meta+z")
    assert center() == red
    button(p, "Maximize Camera").click()
    p.wait_for_function("document.querySelector('.xp-paint__draw').width>900")
    assert center() == red
    button(p, "Restore Camera").click()
    title = p.locator(".xp-titlebar")
    # Resizing during a shape should discard its preview, including on pointer-up.
    button(p, "Rectangle").click()
    original = canvas.evaluate("c=>c.width")
    r = canvas.bounding_box()
    p.mouse.move(r["x"]+20, r["y"]+20)
    p.mouse.down()
    p.mouse.move(r["x"]+100, r["y"]+100)
    title.press("Control+Alt+Shift+ArrowLeft")
    p.wait_for_function("w=>document.querySelector('.xp-paint__draw').width<w", arg=original)
    p.mouse.up()
    assert canvas.evaluate("c=>c.getContext('2d').getImageData(55,55,1,1).data[3]") == 0
    for _ in range(7):
        title.press("Control+Alt+Shift+ArrowLeft")
    p.wait_for_function("document.querySelector('.xp-paint__draw').width<600")
    assert center() == red
    button(p, "Fill With Color").click()
    canvas.click()
    assert center()[:3] == [0,0,0]
    button(p, "Undo").click()
    assert center() == red
    button(p, "Text").click()
    field = p.get_by_label("Caption", exact=True)
    field.fill("Keep me")
    field.press("End")
    field.press("a")
    field.press("Control+z")
    assert center() == red
    field.fill("Keep me")
    button(p, "Minimize Camera").click()
    p.locator(".xp-task").click()
    button(p, "Turn on camera").click()
    expect(button(p, "Capture")).to_be_enabled()
    button(p, "Text").click()
    expect(field).to_have_value("Keep me")
    assert center() == red
    button(p, "Clear drawing").click()
    button(p, "Airbrush").click()
    r = canvas.bounding_box()
    p.mouse.move(r["x"] + 80, r["y"] + 80)
    p.mouse.down()
    before = canvas.evaluate("c=>c.toDataURL()")
    p.wait_for_timeout(180)
    assert before != canvas.evaluate("c=>c.toDataURL()")
    p.mouse.up()
    p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
    p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
    p.close()
    print("Paint history, shortcuts, cancellation, window sizing and retention passed", flush=True)


def caption_sessions(p, url):
    warnings = []
    p.on("console", lambda m: warnings.append(m.text) if m.type == "warning" else None)
    start(p, url)
    p.evaluate("devices[0]='External high resolution device '.repeat(8)")
    button(p, "Turn on camera").click()
    expect(button(p, "Capture")).to_be_enabled()
    button(p, "Paint mode").click()
    field = p.get_by_label("Caption", exact=True)
    size = p.get_by_label("Font size")
    canvas = p.locator(".xp-paint__draw")
    layout = """()=>['.xp-win','video','.xp-cam__toolbar','.xp-paint__colors','.xp-paint__draw']
        .map(s=>document.querySelector(s).getBoundingClientRect().toJSON())"""
    before = p.evaluate(layout)
    button(p, "Text").click()
    expect(field).to_be_focused()
    assert p.evaluate(layout) == before
    button(p, "Done").click()
    expect(p.locator(".xp-caption-strip")).to_have_count(0)
    assert p.evaluate(layout) == before
    button(p, "Text").click()
    field.fill("A")
    field.press("Enter")
    p.keyboard.insert_text("Selamat pagi 👋")
    field.press("Meta+Enter")
    expect(field).to_have_count(0)
    button(p, "Edit caption").click()
    expect(field).to_have_value("A\nSelamat pagi 👋")
    size.select_option("8")
    button(p, "Bold").click()
    button(p, "Use #ED1C24 as foreground color").click()
    field.fill("undo this")
    field.dispatch_event("keydown", {"key": "Escape", "isComposing": True})
    expect(field).to_be_visible()
    field.press("Escape")
    button(p, "Edit caption").click()
    expect(field).to_have_value("A\nSelamat pagi 👋")
    expect(size).to_have_value("18")
    expect(button(p, "Bold")).to_have_attribute("aria-pressed", "false")
    assert field.evaluate("e=>e.style.color") == "rgb(255, 255, 255)"
    size.select_option("72")
    for value in ["https://example.org/"+"x"*220, "你好 🌈\nمرحبا بالعالم", "x"*240, "a\n"*120]:
        field.fill(value)
        expect(field).to_have_value(value)
        assert p.evaluate(LAYOUT) is None
    expect(p.locator(".xp-paint__fonts")).to_contain_text("Tiny print")
    assert field.evaluate("e=>e.scrollHeight>e.clientHeight")
    field.fill("Halo")
    expect(field).to_have_css("font-size", "72px")
    handle = p.locator(".xp-caption-drag").bounding_box()
    p.mouse.move(handle["x"]+10, handle["y"]+10)
    p.mouse.down()
    p.mouse.move(handle["x"]+10, 899)
    p.mouse.up()
    assert abs(field.bounding_box()["y"]+field.bounding_box()["height"] -
               canvas.bounding_box()["y"]-canvas.bounding_box()["height"]) < 1
    button(p, "Reset position").click()
    for _ in range(18):
        p.locator(".xp-titlebar").press("Control+Alt+Shift+ArrowLeft")
    expect(field).to_be_visible()
    button(p, "Maximize Camera").click()
    expect(field).to_have_css("font-size", "72px")
    button(p, "Restore Camera").click()
    field.press("Control+Enter")
    button(p, "Edit caption").click()
    canvas.click(position={"x": 32, "y": 100})
    expect(field).to_have_count(0)
    before = p.evaluate(layout)
    button(p, "Edit caption").click()
    button(p, "View").click()
    button(p, "Photo-ready view").click()
    assert p.evaluate(layout) == before
    for selector in [".xp-paint__fonts", ".xp-paint__handle", "textarea", ".xp-caption-drag"]:
        expect(p.locator(selector).first).not_to_be_visible()
    expect(button(p, "Turn off camera")).to_be_visible()
    expect(p.locator(".xp-paint__caption")).to_be_visible()
    p.keyboard.press("Escape")
    button(p, "Edit caption").click()
    expect(field).to_have_value("Halo")
    field.fill("")
    button(p, "Capture").click()
    expect(p.locator(".xp-cam__shot img")).to_have_count(1)
    expect(p.locator(".xp-paint__caption")).to_have_count(0)
    button(p, "Text").click()
    button(p, "Close Camera").click()
    p.wait_for_function("tracks.every(t=>t.readyState==='ended') && revoked.length===1")
    assert not warnings, warnings
    p.close()
    print("Caption sessions, geometry, text fitting, Photo-ready view and cleanup passed", flush=True)


def deadlines(p, url):
    start(p, url)
    p.evaluate("""() => {
      window.hold=true
      const timeout=window.setTimeout
      window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===20000?350:ms,...args)
      const save=HTMLCanvasElement.prototype.toBlob
      window.elapsed=[]
      HTMLCanvasElement.prototype.toBlob=function(...args){
        elapsed.push(performance.now()-window.began)
        return save.apply(this,args)
      }
    }""")
    button(p, "Turn on camera").click()
    expect(p.get_by_label("Preferred resolution")).to_be_disabled()
    expect(button(p, "Try again")).to_be_visible()
    p.evaluate("resumeCamera()")
    p.wait_for_function("tracks[0].readyState==='ended'")
    button(p, "Try again").click()
    capture = button(p, "Capture")
    expect(capture).to_be_enabled()
    timer = p.get_by_label("Capture timer")
    timer.select_option("5")
    for _ in range(3):
        capture.click()
        button(p, "Cancel timer").click()
    capture.click()
    button(p, "Paint mode").click()
    expect(capture).to_be_enabled()
    capture.click()
    p.evaluate("window.dispatchEvent(new Event('blur'))")
    expect(capture).to_be_enabled()
    for n, seconds in enumerate([5, 10]):
        timer.select_option(str(seconds))
        capture.evaluate("b=>{window.began=performance.now();b.click()}")
        if n == 0:
            p.set_viewport_size(dict(width=1280, height=720))
            p.wait_for_timeout(750)
            p.evaluate("()=>{const end=performance.now()+1450; while(performance.now()<end){} }")
        expect(p.locator(".xp-cam__shot")).to_have_count(n+1, timeout=12000)
        elapsed = p.evaluate("elapsed")
        assert len(elapsed)==n+1 and seconds*1000-1 <= elapsed[n] < seconds*1000+800, elapsed
    capture.click()
    button(p, "Close Camera").click()
    p.wait_for_function("tracks.every(t=>t.readyState==='ended') && revoked.length===2")
    print("Timeout, late grant, cancellation and capture deadlines (ms)", elapsed, flush=True)
    p.close()


def stress(p, url):
    start(p, url)
    capture = button(p, "Capture")
    for _ in range(3):
        button(p, "Turn on camera").tap()
        expect(capture).to_be_enabled()
        p.evaluate("window.hold=true; window.resumeCamera=null")
        p.get_by_label("Switch camera", exact=True).select_option("External")
        p.wait_for_function("!!window.resumeCamera")
        button(p, "Turn off camera").tap()
        p.evaluate("resumeCamera()")
        p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
    button(p, "Turn on camera").tap()
    expect(capture).to_be_enabled()
    button(p, "Paint mode").tap()
    button(p, "Text").tap()
    field = p.get_by_label("Caption", exact=True)
    field.fill("Hello\nHalo")
    p.get_by_label("Font size").select_option("72")
    p.set_viewport_size(dict(width=291, height=370))  # reduced space with keyboard
    expect(field).to_be_focused()
    expect(field).not_to_have_css("font-size", "72px")
    for w, h in [(657,291), (291,657)]*3 + [(1440,900)]:
        p.set_viewport_size(dict(width=w, height=h))
    expect(field).to_have_css("font-size", "72px")
    expect(field).to_have_value("Hello\nHalo")
    p.evaluate("document.body.style.zoom='125%'")
    expect(button(p, "Done")).to_be_visible()
    assert p.evaluate("document.querySelector('.xp-paint').scrollWidth<=document.querySelector('.xp-paint').clientWidth")
    p.evaluate("document.body.style.zoom=''")
    button(p, "Magnifier").tap()
    button(p, "Brush").tap()
    canvas = p.locator(".xp-paint__draw")
    r = canvas.bounding_box()
    p.mouse.move(r["x"]+1, r["y"]+1)
    p.mouse.down()
    p.mouse.move(r["x"]+r["width"]+12, r["y"]+1)
    p.mouse.up()
    assert canvas.evaluate("c=>c.getContext('2d').getImageData(c.width-2,1,1,1).data[3]") > 0
    for _ in range(3):
        button(p, "Undo").tap()
        button(p, "Redo").tap()
    button(p, "Eraser").tap()
    canvas.tap(position={"x": 5, "y": 1})
    for i in range(3):
        capture.evaluate("b=>{for(let i=0;i<8;i++)b.click()}")
        expect(p.locator(".xp-cam__shot")).to_have_count(1)
        p.locator(".xp-photo-open").tap()
        p.get_by_role("dialog").get_by_text("Delete").tap()
        p.wait_for_function("n=>revoked.length===n", arg=i+1)
    for _ in range(2):
        button(p, "Close Camera").tap()
        p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
        p.get_by_label("Open Camera", exact=True).tap()
        button(p, "Turn on camera").tap()
        expect(capture).to_be_enabled()
        expect(p.locator(".xp-cam__shot")).to_have_count(0)
    p.close()
    print("Rapid switching, reduced keyboard space, orientation, edge strokes and gallery stress passed", flush=True)


def mobile_camera(p, url):
    start(p, url)
    p.evaluate("""() => {
      devices = ['Front Camera', 'Back Camera']
      const media=navigator.mediaDevices, get=media.getUserMedia
      window.busyLens=false
      media.getUserMedia=async opts=>{
        if (tracks.some(t=>t.readyState==='live')) {
          window.busyLens=true
          throw new DOMException('One camera only','NotReadableError')
        }
        const side=opts.video.facingMode?.exact
        if (side && window.ignoreFacing) throw new DOMException('No facing mode','OverconstrainedError')
        const id=opts.video.deviceId?.exact || devices[side==='environment'?1:0]
        if (window.blockBack && id===devices[1]) throw new DOMException('Busy','NotReadableError')
        const stream=await get({...opts,video:{...opts.video,deviceId:{exact:id}}})
        stream.getVideoTracks()[0].getSettings=()=>({deviceId:id, facingMode:id===devices[1]?'environment':'user'})
        return stream
      }
    }""")
    button(p, "Turn on camera").tap()
    capture = button(p, "Capture")
    flip = button(p, "Flip camera")
    select = p.get_by_label("Switch camera", exact=True)
    expect(capture).to_be_enabled()
    expect(select).to_have_value("Front Camera")
    flip.tap()
    expect(select).to_have_value("Back Camera")
    expect(button(p, "Toggle mirror")).to_have_attribute("aria-pressed", "false")
    expect(capture).to_be_enabled()
    flip.tap()
    expect(select).to_have_value("Front Camera")
    expect(button(p, "Toggle mirror")).to_have_attribute("aria-pressed", "true")
    p.evaluate("window.ignoreFacing=true")
    flip.tap()
    expect(select).to_have_value("Back Camera")
    expect(capture).to_be_enabled()
    select.select_option("Front Camera")
    expect(capture).to_be_enabled()
    p.evaluate("window.blockBack=true")
    flip.tap()
    expect(p.locator(".xp-cam__toolbar [role=alert]")).to_contain_text("restored")
    expect(select).to_have_value("Front Camera")
    expect(capture).to_be_enabled()
    assert not p.evaluate("busyLens")
    p.evaluate("window.blockBack=false; window.portraitStream=true")
    flip.tap()
    expect(capture).to_be_enabled()
    shots = p.locator(".xp-cam__shot img")
    n = 0
    for paint in (False, True):
        if paint:
            button(p, "Paint mode").tap()
            button(p, "Text").tap()
            p.locator("textarea").fill("Halo 👋")
            button(p, "Done").tap()
        for label, x, y in [("4:3",4,3),("3:4",3,4),("Story 9:16",9,16)]:
            button(p, label).tap()
            expect(button(p, label)).to_have_attribute("aria-pressed","true")
            frame = p.locator("video")
            box = frame.bounding_box()
            assert abs(box["width"] - box["height"]*x/y) < .1, box
            capture.tap()
            n += 1
            expect(shots).to_have_count(n)
            w,h = shots.first.evaluate("async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}")
            assert (w,h) == (360,360*y//x), (label,w,h)
            assert frame.bounding_box()["height"] == box["height"]
    p.set_viewport_size(dict(width=844,height=390))
    expect(capture).to_be_in_viewport()
    expect(flip).to_be_in_viewport()
    p.evaluate("window.hold=true")
    flip.tap()
    p.wait_for_function("!!window.resumeCamera")
    button(p, "Turn off camera").tap()
    p.evaluate("resumeCamera()")
    p.wait_for_function("tracks.every(t=>t.readyState==='ended')")
    expect(capture).to_be_disabled()
    p.close()
    print("Mobile exclusive lenses, flip fallback, shutdown and six PNG aspect ratios passed", flush=True)
