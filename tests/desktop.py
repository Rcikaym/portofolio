"""Run against npm start with Python Playwright and Chromium.
Set TEST_WEBKIT=1 to also check desktop icons with Playwright WebKit.
"""
import os
import shutil
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("PORTFOLIO_URL", "http://127.0.0.1:4317")
SIZES = [(320, 568), (375, 812), (390, 844), (751, 854), (768, 1024),
         (1024, 768), (1440, 900), (1920, 1080), (568, 320), (844, 390), (854, 751)]
OUTPUT = os.environ.get("SCREENSHOTS")
errors = []


def page(browser, width=1440, height=900, motion="reduce"):
    p = browser.new_page(viewport={"width": width, "height": height},
                         has_touch=width < 1024, reduced_motion=motion)
    p.set_default_timeout(5000)
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    return p


def save(p, name):
    if OUTPUT:
        p.screenshot(path=Path(OUTPUT) / f"{name}.png")


def visit(p, query=""):
    p.goto(BASE + "/" + query)
    p.wait_for_selector(".xp-stage")


ICON_SIZES = [(280, 568), (291, 657), (320, 568), (375, 812), (390, 844), (430, 932)]

# Check the icons' own scroll area. The root can fit while WebKit clips a column.
ICON_LAYOUT = """() => {
  const group = document.querySelector('.xp-icons')
  const bounds = group.getBoundingClientRect()
  const taskbar = document.querySelector('.xp-taskbar').getBoundingClientRect()
  if (bounds.left < 0 || bounds.right > innerWidth || bounds.top < 0 ||
      bounds.bottom > taskbar.top || group.scrollWidth > group.clientWidth ||
      group.scrollHeight > group.clientHeight) return 'Desktop icon overflow'
  const icons = group.querySelectorAll('.xp-icon')
  if (icons.length !== 10) return 'Missing desktop icons'
  for (const icon of icons) {
    const rect = icon.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
    const content = document.createRange()
    content.selectNodeContents(icon)
    if (!icon.contains(hit) || icon.disabled || icon.tabIndex < 0 ||
        !icon.querySelector('img').naturalWidth ||
        [rect, ...content.getClientRects()].some(r =>
          r.left < bounds.left || r.right > bounds.right ||
          r.top < bounds.top || r.bottom > bounds.bottom)) return icon.textContent
  }
  return null
}"""


def desktop_icons(browser):
    p = page(browser, *ICON_SIZES[0])
    visit(p, "?view=desktop")
    p.wait_for_function("Array.from(document.querySelectorAll('.xp-icon img')).every(i => i.complete)")
    for short, long in ICON_SIZES:
        for w, h in [(short, long), (long, short)]:
            p.set_viewport_size({"width": w, "height": h})
            issue = p.evaluate(ICON_LAYOUT)
            assert not issue, (w, h, issue)
            save(p, f"icons-{browser.browser_type.name}-{w}x{h}")
    p.set_viewport_size({"width": 291, "height": 657})
    for icon in p.locator(".xp-icon").all():
        icon.tap()
        p.locator(".xp-win.is-active .xp-tbtn--close").tap()
        expect(p.locator(".xp-win.is-active")).to_have_count(0)
    p.close()
    print("Desktop icons passed", browser.browser_type.name, flush=True)


def bounds(p):
    p.wait_for_timeout(100)
    assert p.evaluate("""() => {
      const taskbar = document.querySelector('.xp-taskbar').getBoundingClientRect()
      const title = document.querySelector('.is-active .xp-titlebar').getBoundingClientRect()
      return document.documentElement.scrollWidth <= innerWidth &&
        title.x >= 0 && title.right <= innerWidth && title.y >= 0 &&
        title.bottom <= taskbar.y && taskbar.bottom <= innerHeight
    }"""), p.url


def responsive(browser, w, h):
    p = page(browser, w, h)
    visit(p)
    expect(p.locator("[data-anchor='readme']")).to_be_visible()
    bounds(p)
    save(p, f"home-{w}")
    p.locator(".xp-start").click()
    menu = p.locator(".xp-startmenu")
    expect(menu).to_be_visible()
    box = menu.bounding_box()
    assert box["y"] >= 0 and box["x"] + box["width"] <= w
    save(p, f"start-{w}")
    editor = menu.get_by_text("workspace", exact=True)
    editor.tap() if w < 1024 else editor.click()
    p.wait_for_selector("#ide-editor")
    for i in range(2):
        bounds(p)
        save(p, f"editor{i}-{w}")
        side = p.locator(".ide-side")
        if side.count():
            panel = side.bounding_box()
            assert panel["x"] + panel["width"] <= p.locator("#ide-editor").bounding_box()["x"]
        p.locator(".is-active .xp-tbtn").nth(1).click()
    p.keyboard.press("Control+b")
    if not side.count():
        p.keyboard.press("Control+b")
    side.locator(".ide-tree-name").filter(has_text="skills.txt").click()
    p.wait_for_selector("#ide-editor [data-anchor='skills']")
    if w < 860:
        expect(side).to_have_count(0)
    p.get_by_role("tab", name="README.md").click()
    p.locator("#ide-editor .career-open").click()
    bounds(p)
    save(p, f"career-{w}")
    p.locator(".career").get_by_text("PLC Manufacturing Execution System", exact=True).click()
    bounds(p)
    expect(p.locator(".plc-diagram [role=img]")).to_be_visible()
    assert "project=plc-mes" in p.url
    p.go_back()
    expect(p.locator(".is-active .career")).to_be_visible()
    p.go_forward()
    expect(p.locator(".is-active .plc-diagram")).to_be_visible()
    p.reload()
    expect(p.locator(".plc-diagram")).to_be_visible()
    p.close()
    print("Passed", w, h, flush=True)


def internet_explorer(browser):
    p = page(browser)
    visit(p, "?view=projects")
    address = p.get_by_label("Address", exact=True)
    listing = p.get_by_role("heading", name="Featured projects")
    expect(p.get_by_role("link", name="Visit Site")).to_have_attribute("href", "https://zavora.life")
    home = "http://fadlan.portfolio/projects"
    invalid = home + "/nonexistent"

    def go(path):
        address.fill(home + path)
        address.press("Enter")

    def toolbar(label):
        p.locator(".xp-ie__toolbar").get_by_role("button", name=label, exact=True).click()

    go("/nonexistent")
    error = p.get_by_role("heading", name="The page cannot be displayed")
    expect(error).to_be_visible()
    # Ordinary activation should retain even the simulated error page.
    p.locator(".xp-tbtn").first.click()
    p.locator(".xp-task").click()
    expect(address).to_have_value(invalid)
    p.get_by_label("Open Internet Explorer — Projects", exact=True).click()
    expect(listing).to_be_visible()
    expect(address).to_have_value(home)
    expect(p).to_have_url(BASE + "/?view=projects")
    toolbar("Back")
    expect(error).to_be_visible()
    toolbar("Forward")
    expect(listing).to_be_visible()
    toolbar("Refresh")
    expect(listing).to_be_visible()

    # Browser Back must select the second NimeList visit, with its own IE neighbours.
    for slug in ["nimelist", "jira-wanna-be", "nimelist", "a-gift"]:
        go("/" + slug)
        expect(p).to_have_url(BASE + "/?app=iexplore&project=" + slug)
    p.go_back()
    expect(address).to_have_value(home + "/nimelist")
    p.go_forward()
    expect(address).to_have_value(home + "/a-gift")
    p.go_back()
    toolbar("Back")
    expect(address).to_have_value(home + "/jira-wanna-be")
    toolbar("Forward")
    expect(address).to_have_value(home + "/nimelist")
    toolbar("Home")
    expect(listing).to_be_visible()
    visit(p, "?app=iexplore&project=nimelist")
    expect(address).to_have_value(home + "/nimelist")
    p.reload()
    expect(address).to_have_value(home + "/nimelist")
    toolbar("Back")
    expect(listing).to_be_visible()
    p.close()
    print("Internet Explorer history passed", flush=True)


def document_instances(browser):
    p = page(browser)
    visit(p, "?app=iexplore&project=nimelist")
    p.get_by_role("button", name="Open in WordPad").click()
    p.get_by_label("Open Editor", exact=True).click()
    p.keyboard.press("Control+k")
    p.locator("#ide-go").fill("nimelist")
    p.keyboard.press("Enter")
    expect(p.locator(".project-study")).to_have_count(3)
    docs = p.locator("[data-anchor='project-nimelist']")
    expect(docs).to_have_count(2)
    ids = docs.evaluate_all("nodes => nodes.map(el => el.id)")
    assert len(set(ids)) == 2

    def check_ids():
        duplicates = p.evaluate("""() => {
          const ids = Array.from(document.querySelectorAll('[id]'), el => el.id);
          return ids.filter((id, i) => ids.indexOf(id) !== i);
        }""")
        assert not duplicates, duplicates

    check_ids()
    p.get_by_role("button", name="View", exact=True).click()
    p.get_by_role("menuitem", name="Outline").click()
    p.locator(".ide-side").get_by_text("Stack", exact=True).click()
    expect(p.locator("#ide-editor [data-anchor='project-nimelist-stack']")).to_be_in_viewport()
    assert p.locator(".xp-wordpad [data-slot=scroll-area-viewport]").evaluate("el => el.scrollTop") == 0
    p.get_by_label("Minimize Editor", exact=False).click()
    check_ids()
    expect(docs).to_have_count(2)
    p.locator(".xp-task").filter(has_text="Editor").click()
    expect(p.get_by_role("tab", name="nimelist.md")).to_have_attribute("aria-selected", "true")
    assert docs.evaluate_all("nodes => nodes.map(el => el.id)") == ids
    p.get_by_role("tab", name="README.md").click()
    p.locator(".xp-start").click()
    p.locator(".xp-startmenu").get_by_text("My Documents").click()
    expect(p.locator("[data-anchor='readme-index']")).to_have_count(2)
    check_ids()
    p.close()
    print("Simultaneous document and outline checks passed", flush=True)


def start_shortcuts(browser):
    p = page(browser, 375, 812)
    visit(p, "?view=desktop")
    menu = p.locator(".xp-startmenu")
    start = p.locator(".xp-start")

    def shortcut(name):
        start.tap()
        menu.get_by_role("button", name=name).tap()

    shortcut("Search")
    search = p.get_by_label("Search this workspace")
    expect(search).to_be_focused()
    search.fill("NimeList")
    p.locator(".ide-hit").filter(has_text="nimelist.md").first.tap()
    expect(p.locator(".ide-canvas [data-anchor='project-nimelist']")).to_be_visible()
    p.get_by_label("Minimize Editor", exact=False).tap()
    shortcut("Search")
    expect(search).to_be_focused()
    expect(search).to_have_value("NimeList")
    p.keyboard.press("Escape")
    expect(p.get_by_role("tab", name="nimelist.md")).to_have_attribute("aria-selected", "true")
    shortcut("Control Panel")
    expect(p.locator(".is-active .xp-contact__head")).to_be_visible()
    shortcut("Help and Support")
    expect(p.locator(".is-active [data-anchor='about']")).to_be_visible()
    shortcut("Log Off")
    expect(p.locator(".is-active [data-anchor='readme']")).to_be_visible()
    p.close()
    print("Start shortcuts and touch search passed", flush=True)


def camera_lifecycle(browser):
    p = page(browser, 751, 854)
    # Keep references to Chromium's actual synthetic tracks after React unmounts
    # the video. The first request models a denial without a real permission UI.
    p.add_init_script("""(() => {
      const media = navigator.mediaDevices;
      const acquire = media.getUserMedia.bind(media);
      window.requests = [];
      window.tracks = [];
      media.getUserMedia = async constraints => {
        requests.push(constraints.video.facingMode);
        if (requests.length === 1) throw new DOMException("Denied", "NotAllowedError");
        const stream = await acquire(constraints);
        tracks.push(stream.getVideoTracks()[0]);
        return stream;
      };
    })()""")
    visit(p, "?app=camera")
    turn_on = p.get_by_role("button", name="Turn on camera")
    capture = p.get_by_role("button", name="Capture", exact=True)

    def check_stream(index, mode):
        p.wait_for_function("""i => {
          const video = document.querySelector('video');
          return tracks[i]?.readyState === 'live' && video?.videoWidth > 0 &&
            video.srcObject?.getVideoTracks()[0] === tracks[i];
        }""", arg=index)
        assert p.evaluate("requests.at(-1)") == mode
        assert p.evaluate("tracks.slice(0,-1).every(t => t.readyState === 'ended')")

    turn_on.tap()
    expect(p.get_by_text("Camera blocked")).to_be_visible()
    expect(capture).to_be_disabled()
    p.get_by_role("button", name="Try again").tap()
    check_stream(0, "user")
    p.get_by_role("button", name="Switch camera").tap()
    check_stream(1, "environment")
    p.get_by_role("button", name="Paint mode").tap()
    p.get_by_role("button", name="Switch", exact=True).tap()
    check_stream(2, "user")
    p.get_by_label("Minimize Camera", exact=True).tap()
    p.wait_for_function("tracks[2].readyState === 'ended'")
    p.locator(".xp-task").tap()
    expect(turn_on).to_be_visible()
    expect(capture).to_be_disabled()
    turn_on.tap()
    check_stream(3, "user")
    p.get_by_label("Close Camera", exact=True).tap()
    p.wait_for_function("tracks.length === 4 && tracks.every(t => t.readyState === 'ended')")
    p.close()
    print("Camera denial, retry, facing modes and stream cleanup passed", flush=True)


def paint_tools(browser):
    p = page(browser, 960, 820)
    visit(p, "?app=camera")

    def button(name):
        return p.get_by_role("button", name=name, exact=True)

    def tool(name):
        button(name).tap()
        expect(button(name)).to_have_attribute("aria-pressed", "true")

    button("Paint mode").tap()
    canvas = p.locator(".xp-paint__draw")

    def drag():
        rect = canvas.bounding_box()
        x, y = rect["x"] + 50, rect["y"] + 100
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x + 160, y + 160, steps=8)
        p.mouse.up()

    def pixel(x, y):
        return canvas.evaluate("""(c, [x,y]) =>
          Array.from(c.getContext('2d').getImageData(x,y,1,1).data)""", [x, y])

    def ink():
        return canvas.evaluate("""c => {
          const data = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          let count = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
          return count;
        }""")

    # Off is a waiting screen. It should neither draw nor block camera controls.
    drag()
    assert ink() == 0
    expect(button("Capture")).to_be_disabled()
    button("Turn on camera").tap()
    p.wait_for_function("document.querySelector('.xp-paint video')?.videoWidth > 0")
    video = p.locator(".xp-paint video")
    button("Pencil").focus()
    p.keyboard.press("m")
    expect(video).to_have_attribute("title", "Mirror is off — double-click for selfie view")
    button("Toggle mirror").tap()
    expect(video).to_have_attribute("title", "Mirror is on — double-click for true view")

    red = [237, 28, 36, 255]
    button("Use #ED1C24 as foreground color").tap()
    tool("Pencil")
    drag()
    pencil = ink()
    assert pencil > 100
    button("Clear").tap()
    tool("Brush")
    drag()
    assert ink() > pencil and pixel(130, 180) == red
    tool("Eraser")
    drag()
    assert pixel(130, 180)[3] == 0
    button("Clear").tap()
    tool("Airbrush")
    drag()
    assert ink() > 0
    for shape in ["Line", "Ellipse", "Rounded Rectangle", "Rectangle"]:
        button("Clear").tap()
        tool(shape)
        drag()
        assert ink() > 0, shape
        if shape == "Line":
            assert pixel(130, 180) == red
        else:
            assert pixel(130, 100) == red and pixel(130, 180)[3] == 0, shape
            assert (pixel(50, 100) == red) == (shape == "Rectangle"), shape

    tool("Fill With Color")
    button("Use #FFFFFF as foreground color").tap()
    canvas.tap(position={"x": 130, "y": 180})
    assert pixel(130, 180) == [255] * 4 and pixel(10, 10)[3] == 0
    tool("Pick Color")
    canvas.tap(position={"x": 130, "y": 100})
    expect(p.locator(".xp-paint__colorbox")).to_have_attribute(
        "aria-label", "Foreground #ed1c24, background #FFFFFF")
    button("Clear").tap()
    tool("Magnifier")
    assert video.evaluate("el => el.classList.contains('is-zoom')")
    drag()
    assert ink() == 0
    tool("Fill With Color")
    button("Use #FFFFFF as foreground color").tap()
    canvas.tap()
    assert ink() == canvas.evaluate("c => c.width * c.height")
    button("Camera mode").tap()
    button("Paint mode").tap()
    p.wait_for_function("""() => {
      const c = document.querySelector('.xp-paint__draw');
      return c.getContext('2d').getImageData(0,0,1,1).data[3] === 255 &&
        document.querySelector('.xp-paint video')?.videoWidth > 0;
    }""")
    tool("Text")
    button("Use #ED1C24 as foreground color").tap()
    p.get_by_label("Caption", exact=True).fill("Paint QA")
    button("Bold").tap()
    expect(p.locator(".xp-paint__caption")).to_have_text("Paint QA")
    button("Capture").tap()
    shot = p.locator(".xp-cam__shot img")
    expect(shot).to_have_count(1)
    # Decode the captured PNG itself. The white canvas, dark caption bar and
    # red text must all survive compositing over the synthetic video stream.
    assert shot.evaluate("""async img => {
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const [r,g,b] = ctx.getImageData(10,10,1,1).data;
      const row = ctx.getImageData(0,c.height-40,c.width,40).data;
      let text = 0, bar = 0;
      for (let i = 0; i < row.length; i += 4) {
        if (row[i] > 200 && row[i+1] < 65 && row[i+2] < 65) text++;
        if (row[i] < 140 && row[i] === row[i+1]) bar++;
      }
      return img.src.startsWith('data:image/png') && r+g+b === 765 && text > 20 && bar > 500;
    }""")
    button("Delete").tap()
    expect(shot).to_have_count(0)
    p.close()
    print("All 12 Paint tools, mirror, mode switching and PNG caption passed", flush=True)


def career_print(browser):
    p = page(browser)
    visit(p)
    p.locator(".career-open").click()
    expect(p.locator(".xp-win")).to_have_count(2)
    expect(p.get_by_role("button", name="Print overview")).to_be_visible()
    p.emulate_media(media="print")
    for selector in [".xp-win:not(.is-active)", ".xp-taskbar", ".career-tools", ".is-active .xp-titlebar"]:
        expect(p.locator(selector)).to_be_hidden()
    expect(p.locator(".career h2")).to_have_count(4)
    assert p.locator(".career").evaluate("el => el.scrollHeight <= el.clientHeight + 1")
    data = p.pdf(format="A4")
    assert data.startswith(b"%PDF-") and data.rstrip().endswith(b"%%EOF")
    if OUTPUT:
        Path(OUTPUT, "print-check.pdf").write_bytes(data)
    # The print layout and PDF are always checked. Where Poppler is available,
    # also verify text across page breaks, including the last credential.
    if shutil.which("pdftotext"):
        result = subprocess.run(["pdftotext", "-", "-"], input=data, capture_output=True, check=True)
        text = " ".join(result.stdout.decode().split())
        for content in ["Fadlan Hamsyari Priyanto", "Work experience", "Featured projects",
                        "Technical skills", "Education, certifications and achievements",
                        "TOEIC Listening & Reading", "855/990"]:
            assert content in text, content
        for chrome in ["Quick navigation", "README.rtf", "Print overview", "Back to desktop"]:
            assert chrome not in text, chrome
    p.close()
    print("Career Overview print layout and A4 PDF passed", flush=True)


def exercise(browser):
    p = page(browser, motion="no-preference")
    visit(p)
    expect(p.locator(".xp-boot__skip")).to_be_visible()
    p.keyboard.press("Escape")
    expect(p.locator(".xp-boot")).to_have_count(0)
    p.reload()
    expect(p.locator(".xp-titlebar")).to_be_visible()
    expect(p.locator(".xp-boot")).to_have_count(0)
    p.locator(".xp-start").click()
    p.keyboard.press("Escape")
    expect(p.locator(".xp-start")).to_be_focused()
    active = p.locator(".xp-win.is-active")
    close = active.locator(".xp-tbtn--close")
    for selector in [".xp-resize", ".xp-titlebar"]:
        box = active.bounding_box()
        target = active.locator(selector).bounding_box()
        p.mouse.move(target["x"] + target["width"] * .75, target["y"] + target["height"] * .75)
        p.mouse.down()
        x, y = (1435, 897) if selector == ".xp-resize" else (1, 1)
        p.mouse.move(x, y, steps=5)
        p.mouse.up()
        bounds(p)
        assert active.bounding_box() != box
    active.locator("[aria-label^=Maximize]").click()
    active.locator("[aria-label^=Restore]").click()
    active.locator("[aria-label^=Minimize]").click()
    p.locator(".xp-task").click()
    active.get_by_text("View Experience", exact=True).click()
    p.locator("#xp-log-filter").fill("BIOS")
    expect(p.locator(".xp-logview__count")).to_contain_text("1 of 8")
    close.click()
    active.get_by_text("View Projects", exact=True).click()
    expect(active.locator(".xp-ie__cards li")).to_have_count(8)
    active.get_by_text("View Case Study").nth(3).click()
    expect(active.get_by_text("Backend", exact=True)).to_be_visible()
    expect(active.locator(".xp-ie__spec")).to_contain_text("live demo requires sign-in")
    p.go_back()
    expect(active.locator(".xp-ie__cards")).to_have_count(2)
    p.go_forward()
    expect(active.locator(".project-study")).to_be_visible()
    active.get_by_label("Back", exact=True).click()
    active.get_by_label("Forward", exact=True).click()
    active.get_by_label("Refresh", exact=True).click()
    active.get_by_text("Open in WordPad").click()
    expect(active.locator(".spec a")).to_have_count(3)
    close.click()
    active.get_by_label("Home", exact=True).click()
    close.click()
    active.get_by_text("Contact Me", exact=True).first.click()
    p.evaluate("Object.defineProperty(navigator, 'clipboard', {configurable:true, value:undefined})")
    active.get_by_text("Copy email").click()
    expect(active.locator("[role=status]")).to_contain_text("blocked")
    p.evaluate("delete navigator.clipboard")
    p.context.grant_permissions(["clipboard-read", "clipboard-write"])
    active.get_by_text("Copy email").click()
    expect(active.locator("[role=status]")).to_contain_text("copied")
    assert p.evaluate("navigator.clipboard.readText()") == "fdlnh12@gmail.com"
    close.click()
    close.click()
    p.get_by_label("Open Terminal", exact=True).click()
    terminal = p.locator("#xp-term-input")
    terminal.fill("he")
    terminal.press("Tab")
    expect(terminal).to_have_value("help ")
    terminal.press("Enter")
    terminal.fill("cat work/zavora.md")
    terminal.press("Enter")
    expect(active.locator("[data-anchor='project-zavora']")).to_be_visible()
    close.click()
    terminal.press("ArrowUp")
    expect(terminal).to_have_value("cat work/zavora.md")
    active.locator("[aria-label^=Minimize]").click()
    p.locator(".xp-task").click()
    expect(terminal).to_have_value("cat work/zavora.md")
    close.click()
    p.get_by_label("Open My Computer").click()
    active.locator(".ide-tree-name").filter(has_text="experience.log").click()
    expect(active.locator("[data-anchor='experience']")).to_be_visible()
    close.click()
    close.click()
    p.get_by_label("Open Camera", exact=True).click()
    active.get_by_text("Turn on camera").click()
    expect(active.get_by_text("Capture", exact=True)).to_be_enabled()
    p.wait_for_function("document.querySelector('video').videoWidth > 0")
    active.get_by_text("Capture", exact=True).click()
    expect(active.locator(".xp-cam__shot")).to_have_count(1)
    active.get_by_text("Paint mode").click()
    expect(active.locator(".xp-paint")).to_be_visible()
    close.click()
    visit(p, "?view=about")
    expect(active.locator("[data-anchor='about'] h1")).to_have_text("Fadlan Hamsyari Priyanto")
    visit(p, "?view=skills")
    active.locator("summary").first.click()
    active.locator(".project-shortcut").filter(has_text="NimeList").first.click()
    expect(active.locator("[data-anchor='project-nimelist']")).to_be_visible()
    visit(p, "?app=editor&file=experience.log")
    expect(active.locator("[data-anchor='experience']")).to_be_visible()
    active.get_by_role("button", name="Help", exact=True).click()
    active.get_by_role("menuitem", name="Keyboard").click()
    expect(p.get_by_role("dialog")).to_be_visible()
    p.keyboard.press("Escape")
    p.keyboard.press("Control+k")
    p.locator("#ide-go").fill("nimelist")
    p.keyboard.press("Enter")
    expect(active.locator("[data-anchor='project-nimelist']")).to_be_visible()
    p.go_back()
    expect(active.locator("[data-anchor='experience']")).to_be_visible()
    visit(p, "?project=does-not-exist")
    expect(active.locator("[data-anchor='readme']")).to_be_visible()
    visit(p, "?view=recruiter")
    expect(p.locator(".xp-boot")).to_have_count(0)
    active.get_by_text("Back to desktop").click()
    expect(active).to_have_count(0)
    p.get_by_label("Open Career Overview").click()
    expect(active.locator(".career")).to_be_visible()
    visit(p, "?theme=ide")
    expect(p.locator(".ide")).to_be_visible()
    visit(p)
    expect(p.locator(".ide")).to_be_visible()
    p.goto(BASE + "/?classic=1&theme=unix")
    expect(p.locator(".shell")).to_be_attached()
    p.close()
    print("Desktop interactions passed", flush=True)


with sync_playwright() as pw:
    if os.environ.get("TEST_WEBKIT"):
        with pw.webkit.launch() as webkit:
            desktop_icons(webkit)
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    try:
        desktop_icons(browser)
        internet_explorer(browser)
        document_instances(browser)
        start_shortcuts(browser)
        camera_lifecycle(browser)
        paint_tools(browser)
        career_print(browser)
        exercise(browser)
        for size in SIZES:
            responsive(browser, *size)
    finally:
        if errors:
            print(errors[:5])
        browser.close()
    assert not errors, errors
