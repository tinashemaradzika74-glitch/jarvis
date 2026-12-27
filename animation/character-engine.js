

'use strict';

// ==================================================
// JARVIS CHARACTER ENGINE V3
// Procedural 2D Cartoon Character Generation
// ==================================================

class JarvisCharacter {

  constructor(options = {}) {
    const generated = options.description
      ? JarvisCharacter.parseDescription(options.description)
      : {};

    const config = { ...generated, ...options };

    this.name = config.name || "Alex";
    this.description = config.description || "";

    this.appearance = {
      skin: config.skin || "#bd805e",
      hair: config.hair || "#211c25",
      shirt: config.shirt || "#2878d0",
      trousers: config.trousers || "#202d40",
      shoes: config.shoes || "#252525",
      eyes: config.eyes || "#30231e",
      hairStyle: config.hairStyle || "spiky",
      headShape: config.headShape || "oval",
      bodyShape: config.bodyShape || "average",
      accessory: config.accessory || "none"
    };

    this.expression = config.expression || "neutral";
    this.pose = "idle";

    this.position = {
      x: config.x || 500,
      y: config.y || 500
    };

    this.scale = config.scale || 1;
    this.eyeDirection = 0;
    this.blinkOffset = 0;
    this.mouthOpen = 0;
    this.animationSpeed = 1;
  }

  // ------------------------------------------
  // CREATE A CHARACTER FROM A WRITTEN DESCRIPTION
  // ------------------------------------------

  static fromDescription(description) {
    return new JarvisCharacter({
      ...JarvisCharacter.parseDescription(description),
      description
    });
  }

  static parseDescription(description) {
    const text = String(description || "").toLowerCase();

    const result = {};

    // Hair styles
    if (text.includes("curly")) result.hairStyle = "curly";
    else if (text.includes("spiky")) result.hairStyle = "spiky";
    else if (text.includes("long hair")) result.hairStyle = "long";
    else if (text.includes("short hair")) result.hairStyle = "short";
    else if (text.includes("bald")) result.hairStyle = "bald";

    // Hair colours
    if (text.includes("blonde") || text.includes("blond"))
      result.hair = "#e5bd63";
    else if (text.includes("ginger") || text.includes("red hair"))
      result.hair = "#a94d28";
    else if (text.includes("white hair"))
      result.hair = "#eeeeee";
    else if (text.includes("brown hair"))
      result.hair = "#593820";
    else if (text.includes("black hair"))
      result.hair = "#17151a";

    // Skin tones
    if (text.includes("pale skin"))
      result.skin = "#f2d3bc";
    else if (text.includes("dark skin"))
      result.skin = "#70432f";
    else if (text.includes("brown skin"))
      result.skin = "#a96e4e";
    else if (text.includes("light skin"))
      result.skin = "#e5b99b";

    // Eye colours
    if (text.includes("blue eyes"))
      result.eyes = "#3986cf";
    else if (text.includes("green eyes"))
      result.eyes = "#43834c";
    else if (text.includes("brown eyes"))
      result.eyes = "#59351f";

    // Clothing colours
    if (text.includes("red jacket") || text.includes("red shirt"))
      result.shirt = "#c73535";
    else if (text.includes("blue jacket") || text.includes("blue shirt"))
      result.shirt = "#2878d0";
    else if (text.includes("green jacket") || text.includes("green shirt"))
      result.shirt = "#328454";
    else if (text.includes("black jacket") || text.includes("black shirt"))
      result.shirt = "#242424";
    else if (text.includes("yellow jacket"))
      result.shirt = "#e5bd35";
    else if (text.includes("purple jacket"))
      result.shirt = "#7547a8";

    if (text.includes("white trainers"))
      result.shoes = "#eeeeee";
    else if (text.includes("red shoes"))
      result.shoes = "#c73535";

    if (text.includes("black trousers"))
      result.trousers = "#202020";
    else if (text.includes("blue jeans"))
      result.trousers = "#304e87";
    else if (text.includes("grey trousers"))
      result.trousers = "#777777";

    // Face and accessories
    if (text.includes("glasses"))
      result.accessory = "glasses";
    else if (text.includes("sunglasses"))
      result.accessory = "sunglasses";

    if (text.includes("square face"))
      result.headShape = "square";
    else if (text.includes("round face"))
      result.headShape = "round";

    if (text.includes("slim"))
      result.bodyShape = "slim";
    else if (text.includes("broad") || text.includes("muscular"))
      result.bodyShape = "broad";

    if (text.includes("happy"))
      result.expression = "happy";
    else if (text.includes("angry"))
      result.expression = "angry";
    else if (text.includes("sad"))
      result.expression = "sad";
    else if (text.includes("surprised"))
      result.expression = "surprised";

    return result;
  }

  // ------------------------------------------
  // MAIN RENDERER
  // ------------------------------------------

  draw(ctx, time = 0) {
    if (!ctx) return;

    ctx.save();

    ctx.translate(this.position.x, this.position.y);
    ctx.scale(this.scale, this.scale);

    const a = this.appearance;
    const t = time * this.animationSpeed;

    const walking = this.pose === "walk"
      ? Math.sin(t * 0.008)
      : this.pose === "run"
      ? Math.sin(t * 0.015)
      : 0;

    const running = this.pose === "run";
    const jumping = this.pose === "jump";

    const bob = jumping
      ? -Math.abs(Math.sin(t * 0.008)) * 35
      : Math.abs(walking) * 3;

    // Character shadow
    ctx.fillStyle = "rgba(0,0,0,0.20)";
    ctx.beginPath();
    ctx.ellipse(
      0, 12, jumping ? 48 : 65,
      12, 0, 0, Math.PI * 2
    );
    ctx.fill();

    ctx.translate(0, -bob);

    // Back accessories and body parts
    this.drawBackDetails(ctx, a);
    this.drawLegs(ctx, a, walking, running);
    this.drawBody(ctx, a);
    this.drawArms(ctx, a, walking, running);
    this.drawHead(ctx, a, t);

    // Character name
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 4;
    ctx.fillText(this.name, 0, -265);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  // ------------------------------------------
  // LEGS AND SHOES
  // ------------------------------------------

  drawLegs(ctx, a, walking, running) {
    const swing = running ? 0.85 : 0.55;

    [-1, 1].forEach((side, index) => {
      ctx.save();

      ctx.translate(side * 21, 25);
      ctx.rotate((index === 0 ? 1 : -1) * walking * swing);

      ctx.fillStyle = a.trousers;
      this.roundRect(ctx, -16, 0, 32, 86, 11);

      // Knee detail
      ctx.strokeStyle = "rgba(0,0,0,0.15)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 48);
      ctx.quadraticCurveTo(0, 53, 10, 48);
      ctx.stroke();

      // Shoes
      ctx.fillStyle = a.shoes;
      this.roundRect(ctx, -20, 75, 43, 22, 9);

      // Shoe sole
      ctx.fillStyle = "#dddddd";
      this.roundRect(ctx, -20, 92, 43, 5, 2);

      // Shoe detail
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, 83);
      ctx.lineTo(8, 83);
      ctx.stroke();

      ctx.restore();
    });
  }

  // ------------------------------------------
  // BODY AND CLOTHING
  // ------------------------------------------

  drawBody(ctx, a) {
    const width = a.bodyShape === "slim" ? 76 :
      a.bodyShape === "broad" ? 112 : 92;

    ctx.fillStyle = a.shirt;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -120, width, 150, 24);
    ctx.fill();

    // Collar
    ctx.fillStyle = this.shade(a.shirt, -25);
    ctx.beginPath();
    ctx.moveTo(-19, -116);
    ctx.lineTo(0, -98);
    ctx.lineTo(19, -116);
    ctx.lineTo(10, -88);
    ctx.lineTo(-10, -88);
    ctx.closePath();
    ctx.fill();

    // Shirt seams
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(0, 20);
    ctx.stroke();

    // Clothing folds
    ctx.beginPath();
    ctx.moveTo(-width / 2 + 12, -25);
    ctx.quadraticCurveTo(-15, -17, -5, -23);
    ctx.moveTo(10, -5);
    ctx.quadraticCurveTo(25, 2, width / 2 - 12, -8);
    ctx.stroke();

    // Pockets
    ctx.strokeStyle = "rgba(0,0,0,0.2)";
    ctx.strokeRect(width / 2 - 30, -65, 17, 23);

    // Neck
    ctx.fillStyle = a.skin;
    ctx.fillRect(-13, -145, 26, 35);
  }

  // ------------------------------------------
  // ARMS AND HANDS
  // ------------------------------------------

  drawArms(ctx, a, walking, running) {
    [-1, 1].forEach(side => {
      ctx.save();

      ctx.translate(side * 43, -103);

      let rotation = side * 0.12 + walking * 0.45;

      if (this.pose === "wave" && side === 1)
        rotation = -1.9;

      if (running)
        rotation += side * 0.3;

      ctx.rotate(rotation);

      // Upper arm sleeve
      ctx.fillStyle = a.shirt;
      ctx.beginPath();
      ctx.roundRect(-13, -3, 26, 52, 12);
      ctx.fill();

      // Forearm
      ctx.strokeStyle = a.skin;
      ctx.lineWidth = 17;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(0, 42);
      ctx.lineTo(side * 4, 83);
      ctx.stroke();

      // Wrist
      ctx.fillStyle = a.skin;
      ctx.beginPath();
      ctx.arc(side * 4, 83, 10, 0, Math.PI * 2);
      ctx.fill();

      this.drawHand(ctx, side * 4, 88, a.skin);

      ctx.restore();
    });
  }

  drawHand(ctx, x, y, skin) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, 5, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fingers
    ctx.strokeStyle = skin;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";

    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 8);
      ctx.lineTo(i * 6, 19);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawBackDetails(ctx, a) {
    // Simple back collar and shoulder details
    ctx.fillStyle = this.shade(a.shirt, -15);
    ctx.beginPath();
    ctx.ellipse(0, -108, 25, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ------------------------------------------
  // HEAD AND FACE
  // ------------------------------------------

  drawHead(ctx, a, time) {
    ctx.save();
    ctx.translate(0, -174);

    // Ears
    ctx.fillStyle = a.skin;
    ctx.beginPath();
    ctx.ellipse(-43, 8, 11, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(43, 8, 11, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Face shape
    ctx.fillStyle = a.skin;
    ctx.beginPath();

    if (a.headShape === "square") {
      ctx.roundRect(-43, -48, 86, 100, 22);
    } else if (a.headShape === "oval") {
      ctx.ellipse(0, 0, 40, 54, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
    }

    ctx.fill();

    // Face shading
    ctx.fillStyle = "rgba(0,0,0,0.07)";
    ctx.beginPath();
    ctx.ellipse(0, 30, 25, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheeks
    if (this.expression === "happy") {
      ctx.fillStyle = "rgba(220,90,90,0.22)";
      ctx.beginPath();
      ctx.arc(-25, 15, 9, 0, Math.PI * 2);
      ctx.arc(25, 15, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawHair(ctx, a);
    this.drawEyes(ctx, a, time);
    this.drawEyebrows(ctx, a);
    this.drawNose(ctx);
    this.drawMouth(ctx);

    // Glasses
    if (a.accessory === "glasses" ||
        a.accessory === "sunglasses") {
      this.drawGlasses(ctx, a.accessory);
    }

    ctx.restore();
  }

  // ------------------------------------------
  // HAIRSTYLES
  // ------------------------------------------

  drawHair(ctx, a) {
    if (a.hairStyle === "bald") return;

    ctx.fillStyle = a.hair;
    ctx.beginPath();

    if (a.hairStyle === "spiky") {
      ctx.moveTo(-43, -17);
      ctx.lineTo(-53, -53);
      ctx.lineTo(-27, -43);
      ctx.lineTo(-15, -73);
      ctx.lineTo(2, -48);
      ctx.lineTo(24, -70);
      ctx.lineTo(34, -40);
      ctx.lineTo(50, -48);
      ctx.lineTo(42, -5);
      ctx.lineTo(-43, -5);

    } else if (a.hairStyle === "curly") {
      for (let i = 0; i < 11; i++) {
        const angle = Math.PI + i * Math.PI / 10;
        const x = Math.cos(angle) * 39;
        const y = Math.sin(angle) * 39 - 8;

        ctx.moveTo(x + 12, y);
        ctx.arc(x, y, 12, 0, Math.PI * 2);
      }

    } else if (a.hairStyle === "short") {
      ctx.arc(0, -8, 45, Math.PI, 0);
      ctx.lineTo(42, -5);
      ctx.lineTo(-42, -5);

    } else if (a.hairStyle === "long") {
      ctx.arc(0, -10, 48, Math.PI, 0);
      ctx.lineTo(48, 48);
      ctx.lineTo(35, 30);
      ctx.lineTo(-43, 48);
      ctx.lineTo(-48, 5);

    } else {
      ctx.arc(0, -8, 45, Math.PI, 0);
      ctx.lineTo(42, -5);
      ctx.lineTo(-42, -5);
    }

    ctx.fill();

    // Hair highlights
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -43);
    ctx.quadraticCurveTo(-5, -57, 10, -45);
    ctx.stroke();
  }

  // ------------------------------------------
  // EYES AND BLINKING
  // ------------------------------------------

  drawEyes(ctx, a, time) {
    const blinkWave = Math.sin(
      (time + this.blinkOffset) * 0.004
    );

    const blinking = blinkWave > 0.992;
    const height = blinking ? 1.5 : 11;

    [-17, 17].forEach(x => {
      // White of eye
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(x, -5, 10, height, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!blinking) {
        // Iris
        ctx.fillStyle = a.eyes;
        ctx.beginPath();
        ctx.arc(
          x + this.eyeDirection,
          -5, 5.5, 0, Math.PI * 2
        );
        ctx.fill();

        // Pupil
        ctx.fillStyle = "#111111";
        ctx.beginPath();
        ctx.arc(
          x + this.eyeDirection,
          -5, 2.7, 0, Math.PI * 2
        );
        ctx.fill();

        // Highlight
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(
          x - 1 + this.eyeDirection,
          -7, 2, 0, Math.PI * 2
        );
        ctx.fill();
      }
    });
  }

  drawEyebrows(ctx, a) {
    ctx.strokeStyle = a.hair;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();

    switch (this.expression) {
      case "happy":
        ctx.moveTo(-28, -19);
        ctx.quadraticCurveTo(-18, -25, -9, -19);
        ctx.moveTo(9, -19);
        ctx.quadraticCurveTo(18, -25, 28, -19);
        break;

      case "sad":
        ctx.moveTo(-28, -25);
        ctx.lineTo(-9, -17);
        ctx.moveTo(9, -17);
        ctx.lineTo(28, -25);
        break;

      case "surprised":
        ctx.moveTo(-28, -30);
        ctx.quadraticCurveTo(-18, -36, -9, -30);
        ctx.moveTo(9, -30);
        ctx.quadraticCurveTo(18, -36, 28, -30);
        break;

      case "angry":
        ctx.moveTo(-28, -14);
        ctx.lineTo(-9, -24);
        ctx.moveTo(9, -24);
        ctx.lineTo(28, -14);
        break;

      default:
        ctx.moveTo(-28, -18);
        ctx.lineTo(-9, -20);
        ctx.moveTo(9, -20);
        ctx.lineTo(28, -18);
    }

    ctx.stroke();
  }

  drawNose(ctx) {
    ctx.strokeStyle = "rgba(90,45,35,0.55)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-5, 9, 0, 12);
    ctx.stroke();
  }

  drawMouth(ctx) {
    ctx.strokeStyle = "#713d36";
    ctx.fillStyle = "#713d36";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";

    ctx.beginPath();

    switch (this.expression) {
      case "happy":
        ctx.arc(0, 3, 15, 0, Math.PI);
        ctx.stroke();

        // Teeth
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(-8, 5, 16, 5, 2);
        ctx.fill();
        break;

      case "sad":
        ctx.arc(0, 25, 13, Math.PI, Math.PI * 2);
        ctx.stroke();
        break;

      case "surprised":
        ctx.beginPath();
        ctx.ellipse(0, 14, 7, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        break;

      case "angry":
        ctx.moveTo(-12, 15);
        ctx.lineTo(12, 15);
        ctx.stroke();
        break;

      default:
        ctx.moveTo(-10, 13);
        ctx.lineTo(10, 13);
        ctx.stroke();
    }
  }

  drawGlasses(ctx, type) {
    ctx.strokeStyle = type === "sunglasses"
      ? "#111111" : "#252525";

    ctx.fillStyle = type === "sunglasses"
      ? "rgba(20,20,20,0.85)"
      : "rgba(255,255,255,0.12)";

    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.roundRect(-32, -17, 26, 23, 6);
    ctx.roundRect(6, -17, 26, 23, 6);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(6, -8);
    ctx.stroke();
  }

  // ------------------------------------------
  // HELPERS AND CONTROLS
  // ------------------------------------------

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  shade(hex, amount) {
    const value = parseInt(hex.replace("#", ""), 16);

    let r = (value >> 16) + amount;
    let g = ((value >> 8) & 255) + amount;
    let b = (value & 255) + amount;

    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));

    return "#" +
      (1 << 24 | r << 16 | g << 8 | b)
        .toString(16).slice(1);
  }

  setExpression(expression) {
    this.expression = expression;
  }

  setPose(pose) {
    this.pose = pose;
  }

  moveTo(x, y) {
    this.position.x = x;
    this.position.y = y;
  }

  lookAt(direction) {
    this.eyeDirection = Math.max(-3, Math.min(3, direction));
  }

  setScale(scale) {
    this.scale = Math.max(0.1, scale);
  }

  setDescription(description) {
    const parsed = JarvisCharacter.parseDescription(description);

    Object.assign(this.appearance, parsed);
    this.description = description;
  }

}

// ------------------------------------------
// EXPORT
// ------------------------------------------

if (typeof module !== "undefined" &&
    typeof module.exports !== "undefined") {
  module.exports = { JarvisCharacter };
}

