/* Page motion for InsureLab.dev. Three parts: small reveals, the pinned "Three steps" story, and the falling
   icon tiles. The last two only exist on the home page. */
(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp01 = function (n) { return Math.min(1, Math.max(0, n)); };

  /* 1. Reveals: add .is-in once an element scrolls into view. */
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      seen.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -14% 0px" });
  document.querySelectorAll(".thing, .rv, .cta").forEach(function (el) { seen.observe(el); });

  /* Example controls on the estimator card. */
  document.querySelectorAll(".softbtn[aria-pressed]").forEach(function (button) {
    button.addEventListener("click", function () {
      button.setAttribute("aria-pressed", button.getAttribute("aria-pressed") === "true" ? "false" : "true");
    });
  });
  /* Contact form. There is no form backend yet, so sending opens the visitor's email app with a
     message to the address in data-mailto, filled in from the fields. */
  document.querySelectorAll("form[data-mailto]").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var to = form.getAttribute("data-mailto");
      var value = function (name) { return (form.elements[name] && form.elements[name].value || "").trim(); };
      var lines = [
        "Name: " + value("name"),
        "Agency: " + value("agency"),
        "Email: " + value("email"),
        "Phone: " + (value("phone") || "not given"),
        "Service: " + value("service"),
        "",
        "What do you need?",
        (value("message") || "(left blank)").replace(/\r?\n/g, "\r\n")
      ];
      var subject = "Call request from " + (value("agency") || value("name"));
      location.href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines.join("\r\n"));
      var note = form.querySelector(".cform-note");
      if (note) {
        note.textContent = "Your email app should open with your request filled in. Press send there to reach us. If nothing opened, email ";
        var link = document.createElement("a");
        link.href = "mailto:" + to;
        link.textContent = to;
        note.appendChild(link);
        note.appendChild(document.createTextNode("."));
        note.classList.add("is-sent");
      }
    });
  });

  document.querySelectorAll("form.est").forEach(function (form) {
    form.addEventListener("submit", function (event) { event.preventDefault(); });
  });


  /* 2. Nav hairline and the "Three steps" story (home page), both driven by scroll position. */
  var nav = document.getElementById("nav");
  var relay = document.querySelector(".relay");
  var stage = relay && relay.querySelector(".stage");
  var timed = relay ? Array.prototype.slice.call(relay.querySelectorAll("[data-from]")) : [];
  var stacked = relay ? Array.prototype.slice.call(relay.querySelectorAll(".link, .node, .done")) : [];
  var pinned = matchMedia("(min-width: 1081px) and (min-height: 700px)");
  var narrow = matchMedia("(max-width: 1080px)");
  var setP = function (el, p) { el.style.setProperty("--p", p.toFixed(4)); };

  function updateStory() {
    if (narrow.matches) {
      /* Stacked layout: each card and connector fills in as it nears the lower part of the screen. */
      var line = innerHeight * 0.74;
      var tops = stacked.map(function (el) { return el.getBoundingClientRect().top; });
      stacked.forEach(function (el, i) { setP(el, clamp01((line - tops[i]) / (el.matches(".link") ? 46 : 70))); });
      return;
    }
    var progress = 1;
    if (pinned.matches) {
      /* Pinned layout: progress runs 0 to 1 while the stage is stuck in place. */
      var pad = parseFloat(getComputedStyle(relay).paddingTop);
      var box = relay.getBoundingClientRect();
      progress = clamp01((parseFloat(getComputedStyle(stage).top) - box.top - pad) / (box.height - pad - stage.offsetHeight));
    }
    timed.forEach(function (el) {
      var from = Number(el.dataset.from), to = Number(el.dataset.to);
      setP(el, 1 - Math.pow(1 - clamp01((progress - from) / (to - from)), 3));
    });
    relay.style.setProperty("--scrolled", progress.toFixed(4));
  }

  /* Back to top. The button shows once the page is scrolled and returns to the top when pressed. */
  var toTop = document.querySelector(".totop");
  var foot = document.querySelector(".foot");
  if (toTop) {
    toTop.addEventListener("click", function () {
      scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      var brand = document.querySelector(".brand");
      if (brand) brand.focus({ preventScroll: true });
    });
  }

  var queued = 0;
  function onScroll() {
    if (queued) return;
    queued = requestAnimationFrame(function () {
      queued = 0;
      nav.classList.toggle("is-scrolled", scrollY > 12);
      if (toTop) {
        toTop.classList.toggle("is-on", scrollY > 200);
        /* Ride above the footer so the button never covers its links. */
        toTop.style.setProperty("--lift", (foot ? Math.max(0, innerHeight - foot.getBoundingClientRect().top) : 0) + "px");
      }
      if (!reduce && relay) updateStory();
    });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* 3. Falling icon tiles, home page only. Skipped for reduced motion, or if the physics library did not load. */
  if (reduce || !window.Matter || !document.querySelector(".hero")) return;
  var loaded = new Promise(function (done) {
    if (document.readyState === "complete") done(); else addEventListener("load", done, { once: true });
  });
  Promise.all([loaded, document.fonts ? document.fonts.ready : null]).then(function () {
    var entrances = document.querySelector(".hero").getAnimations({ subtree: true });
    return Promise.allSettled(entrances.map(function (a) { return a.finished; }));
  }).then(startTiles);

  function startTiles() {
    var M = window.Matter;
    var Engine = M.Engine, Bodies = M.Bodies, Body = M.Body, Composite = M.Composite, Constraint = M.Constraint, Events = M.Events, Query = M.Query;
    var hero = document.querySelector(".hero");
    var bounceHeading = document.querySelector(".svc h2");   /* letters the tiles bounce off */
    var restText = document.querySelector(".statement");     /* tiles come to rest on its first line */
    var sources = Array.prototype.slice.call(document.querySelectorAll(".hero .mark"));
    if (!hero || !bounceHeading || !restText || !sources.length) return;

    var STEP = 1000 / 120;
    var TILE = 2, SOLID = 4, EDGE = 8, SHELF = 16, ALL = TILE | SOLID | EDGE | SHELF;
    var engine = Engine.create({ gravity: { x: 0, y: 2.1 }, positionIterations: 8 });
    var layer = document.createElement("div");
    layer.className = "tile-layer";
    layer.setAttribute("aria-hidden", "true");
    var clones = sources.map(function (el) { return el.cloneNode(true); });
    sources.forEach(function (el) { el.style.visibility = "hidden"; });

    var tiles = [], leaners = [], solidBodies = [], shelfBodies = [], homes = [];
    var floor, floorY = 0, shelf = { left: 0, right: 0, top: 0, bottom: 0 };
    var heroBottom = 0, passLine = 0, pageWidth = 0;
    var grab = null, frameId = 0, lastTime = 0, lastMove = 0, lastWake = 0, snapshot = [], sizeKey = "";
    var atTop = function () { return scrollY < 24; };
    var wasTop = atTop();
    var rad = function (value) { return (parseFloat(value) || 0) * Math.PI / 180; };
    var limit = function (n, max) { return Math.max(-max, Math.min(max, n)); };

    /* Tight page-space boxes around each visible letter, so tiles can land on real glyph shapes. */
    function glyphBoxes(el) {
      var style = getComputedStyle(el), size = parseFloat(style.fontSize);
      var pen = document.createElement("canvas").getContext("2d");
      pen.font = style.fontWeight + " " + size + "px " + style.fontFamily;
      var ref = pen.measureText("x"), content = ref.fontBoundingBoxAscent + ref.fontBoundingBoxDescent;
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), out = [];
      while (walker.nextNode()) {
        var text = walker.currentNode.textContent || "";
        for (var i = 0; i < text.length; i++) {
          if (!text[i].trim()) continue;
          range.setStart(walker.currentNode, i);
          range.setEnd(walker.currentNode, i + 1);
          var r = range.getBoundingClientRect();
          if (!r.width) continue;
          var m = pen.measureText(text[i]);
          var baseline = r.top + (r.height - content) / 2 + ref.fontBoundingBoxAscent + scrollY;
          out.push({ left: r.left, right: r.right, top: baseline - m.actualBoundingBoxAscent, bottom: baseline + m.actualBoundingBoxDescent, line: r.top + scrollY, baseline: baseline });
        }
      }
      return out;
    }
    function pageBox(el) {
      var r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY };
    }
    function solid(category) {
      return function (b) {
        return Bodies.rectangle((b.left + b.right) / 2, (b.top + b.bottom) / 2, b.right - b.left, b.bottom - b.top,
          { isStatic: true, friction: 0.6, collisionFilter: { category: category, mask: TILE } });
      };
    }

    function build() {
      Composite.clear(engine.world, false);
      leaners.forEach(function (l) { l.el.style.translate = l.el.style.rotate = ""; });
      pageWidth = document.documentElement.clientWidth;
      heroBottom = hero.getBoundingClientRect().bottom + scrollY;

      /* Where each tile lives in the hero. */
      homes = sources.map(function (el) {
        var r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + scrollY + r.width / 2, size: r.width, angle: rad(getComputedStyle(el).getPropertyValue("--rot")) };
      });
      clones.forEach(function (el, i) { el.style.width = el.style.height = homes[i].size + "px"; });

      /* The shelf: the first line of the statement. Tiles end up sitting on these letters. */
      var all = glyphBoxes(restText);
      var firstLine = Math.min.apply(null, all.map(function (g) { return g.line; }));
      var shelfGlyphs = all.filter(function (g) { return g.line < firstLine + 3; });
      shelf = {
        left: Math.min.apply(null, shelfGlyphs.map(function (g) { return g.left; })),
        right: Math.max.apply(null, shelfGlyphs.map(function (g) { return g.right; })),
        top: Math.min.apply(null, shelfGlyphs.map(function (g) { return g.top; })),
        bottom: shelfGlyphs[0].baseline
      };
      floorY = Math.min(floorY || scrollY + innerHeight, shelf.bottom);

      /* Things to bounce off on the way down: the giant heading, the service labels and the labelled tiles. */
      var headingGlyphs = glyphBoxes(bounceHeading);
      passLine = Math.max.apply(null, [heroBottom].concat(headingGlyphs.map(function (g) { return g.bottom; })));
      var labels = Array.prototype.slice.call(document.querySelectorAll(".svc-row strong, .svc-row code")).map(pageBox);
      var fixed = headingGlyphs.concat(labels).filter(function (b) { return b.right > b.left; }).map(solid(SOLID));
      shelfBodies = shelfGlyphs.map(solid(SHELF));
      leaners = Array.prototype.slice.call(document.querySelectorAll(".svc-row .tile")).map(function (el) {
        var r = el.getBoundingClientRect(), rest = rad(getComputedStyle(el).rotate);
        var x = r.left + r.width / 2, y = r.top + scrollY + r.height / 2;
        var body = Bodies.rectangle(x, y, el.offsetWidth, el.offsetHeight,
          { isStatic: true, friction: 0.3, chamfer: { radius: el.offsetWidth * 0.25 }, collisionFilter: { category: SOLID, mask: TILE } });
        Body.setAngle(body, rest);
        return { el: el, body: body, x: x, y: y, rest: rest, reach: el.offsetHeight / 2, half: el.offsetWidth / 2, lean: 0, speed: 0 };
      });
      solidBodies = fixed.concat(leaners.map(function (l) { return l.body; }));

      floor = Bodies.rectangle(pageWidth / 2, 0, pageWidth * 3, 1000, { isStatic: true, friction: 0.7, collisionFilter: { category: EDGE, mask: TILE } });
      var wall = function (x) {
        return Bodies.rectangle(x, shelf.bottom / 2, 400, shelf.bottom * 4, { isStatic: true, collisionFilter: { category: EDGE, mask: TILE } });
      };
      Composite.add(engine.world, solidBodies.concat(shelfBodies, [floor, wall(-190), wall(pageWidth + 190)]));

      var previous = tiles;
      tiles = clones.map(function (el, i) {
        var home = homes[i], old = previous[i] && previous[i].body;
        var body = Bodies.rectangle(Math.min(old ? old.position.x : home.x, pageWidth - home.size / 2), old ? old.position.y : home.y, home.size, home.size, {
          chamfer: { radius: home.size * 0.25 }, angle: old ? old.angle : home.angle,
          restitution: 0.3, friction: 0.6, frictionStatic: 0.8, frictionAir: 0.01, density: 0.0022,
          collisionFilter: { category: TILE, mask: EDGE | TILE }
        });
        Composite.add(engine.world, body);
        if (grab && old && grab.bodyB === old) { grab.bodyB = body; body.collisionFilter.mask = ALL; }
        return { el: el, body: body, size: home.size, home: home, touching: false, slide: 0 };
      });
      if (grab) Composite.add(engine.world, grab);
      sizeKey = document.body.offsetWidth + "x" + document.body.offsetHeight;
    }

    var involved = function (list, pair) {
      for (var i = 0; i < list.length; i++) if (list[i].body === pair.bodyA || list[i].body === pair.bodyB) return list[i];
      return null;
    };
    /* A falling tile that hits a labelled tile knocks it, and it sways back. */
    Events.on(engine, "collisionStart", function (event) {
      event.pairs.forEach(function (pair) {
        var leaner = involved(leaners, pair), tile = involved(tiles, pair);
        if (!leaner || !tile || tile.body.speed < 2) return;
        var side = limit((tile.body.position.x - leaner.x) / leaner.half, 1);
        leaner.speed += side * Math.min(tile.body.speed, 22) / 22 * (tile.size / 140) * 2.2;
      });
    });
    Events.on(engine, "collisionActive", function (event) {
      event.pairs.forEach(function (pair) { var tile = involved(tiles, pair); if (tile) tile.touching = true; });
    });

    /* At the top of the page: ignore everything and spring back to the hero position. */
    function goHome(tile) {
      var b = tile.body, home = tile.home;
      b.collisionFilter.mask = 0;
      b.force.y -= b.mass * engine.gravity.y * engine.gravity.scale;
      var turn = home.angle - b.angle;
      Body.setVelocity(b, { x: b.velocity.x * 0.88 + (home.x - b.position.x) * 0.012, y: b.velocity.y * 0.88 + (home.y - b.position.y) * 0.012 });
      Body.setAngularVelocity(b, b.angularVelocity * 0.88 + Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.012);
    }

    /* Anywhere else: fall. */
    function fall(tile) {
      var b = tile.body, x = b.position.x, y = b.position.y;
      /* A tile left behind above the screen drops straight through until it catches up,
         so the tiles follow the reader down the page instead of staying on the first thing they hit. */
      var catchingUp = y < scrollY - tile.size && y < shelf.top - 140;
      var had = b.collisionFilter.mask || 0;
      var inSolid = Query.collides(b, solidBodies), inShelf = Query.collides(b, shelfBodies);
      /* Only start colliding with text once the tile is clear of it, so nothing gets trapped inside a letter. */
      var allow = function (category, hits) { return !catchingUp && ((had & category) || hits.length === 0) ? category : 0; };
      b.collisionFilter.mask = EDGE | TILE | allow(SOLID, inSolid) | allow(SHELF, inShelf);
      var stuck = (b.collisionFilter.mask & SOLID ? [] : inSolid).concat(b.collisionFilter.mask & SHELF ? [] : inShelf);
      if (b.collisionFilter.mask === ALL || catchingUp) tile.slide = 0;
      else if (stuck.length && b.speed < 1.5) {
        var other = stuck[0].bodyA === b ? stuck[0].bodyB : stuck[0].bodyA;
        tile.slide = tile.slide || (x < other.position.x ? -1 : 1);
        Body.setVelocity(b, { x: tile.slide * 3, y: b.velocity.y });
      }
      /* Nudge tiles back over the shelf text if they drift past its ends. */
      var inset = tile.size * 0.3;
      var off = Math.max(shelf.left + inset - x, 0) + Math.min(shelf.right - inset - x, 0);
      if (off && y > heroBottom && b.speed > 1) b.force.x += Math.sign(off) * Math.min(Math.abs(off) + 80, 300) * b.mass * 75e-7;
      /* Tiles in flight slowly turn upright. */
      if (b.speed > 2) Body.setAngularVelocity(b, b.angularVelocity * 0.995 - Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * 0.0011);
    }

    function sway(l) {
      if (!l.lean && !l.speed) return;
      var dt = STEP / 1000, max = rad(3);
      l.speed += (-l.lean * 130 - l.speed * 15) * dt;
      l.lean += l.speed * dt;
      if (Math.abs(l.lean) > max) { l.lean = limit(l.lean, max); l.speed *= -0.2; }
      if (Math.abs(l.lean) < 4e-4 && Math.abs(l.speed) < 0.004) l.lean = l.speed = 0;
      Body.setPosition(l.body, { x: l.x - Math.sin(l.lean) * l.reach, y: l.y - (1 - Math.cos(l.lean)) * l.reach });
      Body.setAngle(l.body, l.rest + l.lean);
    }

    function step(top) {
      tiles.forEach(function (tile) {
        if (grab && grab.bodyB === tile.body) return;
        if (top) goHome(tile); else fall(tile);
      });
      /* Calm tiles that are resting against something, so piles settle instead of jittering. */
      tiles.forEach(function (tile) {
        var b = tile.body, touching = tile.touching;
        tile.touching = false;
        if (!touching || b.speed > 0.6 || (grab && grab.bodyB === b)) return;
        Body.setVelocity(b, { x: b.velocity.x * 0.8, y: b.velocity.y * 0.8 });
        Body.setAngularVelocity(b, b.angularVelocity * 0.8);
      });
      leaners.forEach(sway);
      Engine.update(engine, STEP);
    }

    function paint() {
      tiles.forEach(function (tile) {
        var p = tile.body.position;
        tile.el.style.transform = "translate3d(" + (p.x - tile.size / 2) + "px, " + (p.y - tile.size / 2) + "px, 0) rotate(" + tile.body.angle + "rad)";
      });
      leaners.forEach(function (l) {
        l.el.style.translate = (l.body.position.x - l.x) + "px " + (l.body.position.y - l.y) + "px";
        l.el.style.rotate = l.body.angle + "rad";
      });
    }

    function moved() {
      var changed = tiles.some(function (tile, i) {
        var was = snapshot[i], p = tile.body.position;
        return !was || Math.hypot(p.x - was.x, p.y - was.y) > 1.5 || Math.abs(tile.body.angle - was.angle) > 0.02;
      });
      if (changed) snapshot = tiles.map(function (tile) { return { x: tile.body.position.x, y: tile.body.position.y, angle: tile.body.angle }; });
      return changed;
    }

    function frame(now) {
      var top = atTop(), screenBottom = scrollY + innerHeight;
      /* The floor rides the bottom of the screen until the giant heading has passed, then drops to the shelf. */
      var target = screenBottom > passLine ? shelf.bottom : Math.min(screenBottom, shelf.bottom);
      floorY = top ? target : Math.max(floorY, target);
      Body.setPosition(floor, { x: pageWidth / 2, y: floorY + 500 });
      if (wasTop && !top) {
        tiles.forEach(function (tile) {
          Body.setVelocity(tile.body, { x: (Math.random() - 0.5) * 5, y: 0 });
          Body.setAngularVelocity(tile.body, (Math.random() - 0.5) * 0.08);
        });
      }
      wasTop = top;
      var elapsed = Math.min(now - lastTime, 34);
      lastTime = now;
      for (var t = 0; t < elapsed; t += STEP) step(top);
      paint();
      var swaying = leaners.some(function (l) { return l.lean || l.speed; });
      if (grab || swaying || moved()) lastMove = now;
      /* Go to sleep once nothing has moved for half a second. Scrolling or dragging wakes it. */
      frameId = now - lastMove > 500 || (!grab && now - lastWake > 7000) ? 0 : requestAnimationFrame(frame);
    }
    function wake() {
      lastMove = lastWake = performance.now();
      if (!frameId) { lastTime = lastMove; frameId = requestAnimationFrame(frame); }
    }

    /* Drag and throw with a mouse or pen. Touch is left alone so the page still scrolls. */
    function pickUp(event, index) {
      if (event.pointerType === "touch" || event.button !== 0) return;
      var tile = tiles[index], el = tile.el;
      event.preventDefault();
      el.setPointerCapture(event.pointerId);
      var point = { x: event.pageX, y: event.pageY };
      tile.body.collisionFilter.mask = ALL;
      grab = Constraint.create({ pointA: point, bodyB: tile.body, pointB: { x: point.x - tile.body.position.x, y: point.y - tile.body.position.y }, length: 0, stiffness: 0.12, damping: 0.08 });
      Composite.add(engine.world, grab);
      var follow = function (e) { if (grab) grab.pointA = { x: e.pageX, y: e.pageY }; wake(); };
      el.addEventListener("pointermove", follow);
      el.addEventListener("lostpointercapture", function () {
        if (grab) Composite.remove(engine.world, grab);
        grab = null;
        el.removeEventListener("pointermove", follow);
        wake();
      }, { once: true });
      wake();
    }

    clones.forEach(function (el, i) {
      el.addEventListener("pointerdown", function (event) { pickUp(event, i); });
      layer.appendChild(el);
    });
    document.body.appendChild(layer);
    build();
    addEventListener("scroll", wake, { passive: true });
    var resizeTimer = 0;
    new ResizeObserver(function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (sizeKey !== document.body.offsetWidth + "x" + document.body.offsetHeight) { build(); wake(); }
      }, 150);
    }).observe(document.body);
    paint();
    wake();
  }
})();
