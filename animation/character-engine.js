
'use strict';

// ==========================================
// JARVIS CHARACTER ENGINE V1
// Procedural 2D character generation
// ==========================================

class JarvisCharacter {

  constructor(options = {}) {
    this.name = options.name || "Alex";

    this.appearance = {
      skin: options.skin || "#d99b78",
      hair: options.hair || "#25212a",
      shirt: options.shirt || "#3478c8",
      trousers: options.trousers || "#26354d",
      shoes: options.shoes || "#252525",
      eyes: options.eyes || "#242424",
      hairStyle: options.hairStyle || "spiky",
      headShape: options.headShape || "round",
      bodyShape: options.bodyShape || "average",
      accessory: options.accessory || "none"
    };

    this.expression = "neutral";
    this.pose = "idle";
    this.position = { x: 500, y: 500 };
    this.scale = options.scale || 1;
  }

  draw(ctx, time = 0) {
    ctx.save();

    ctx.translate(
      this.position.x,
      this.position.y
    );

    ctx.scale(this.scale, this.scale);

    const a = this.appearance;

    const moving = this.pose === "walk"
      ? Math.sin(time * 0.008)
      : this.pose === "run"
      ? Math.sin(time * 0.015)
      : 0;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.ellipse(0, 8, 70, 13, 0, 0,
      Math.PI * 2);
    ctx.fill();

    // Legs
    this.drawLeg(ctx, -20, moving, a);
    this.drawLeg(ctx, 20, -moving, a);

    // Body
    this.drawBody(ctx, a);

    // Arms
    this.drawArm(ctx, -1, moving, a);
    this.drawArm(ctx, 1, -moving, a);

    // Head
    this.drawHead(ctx, a);

    // Name
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "center";
    ctx.fillText(this.name, 0, -245);

    ctx.restore();
  }

  drawLeg(ctx, offset, swing, a) {
    ctx.save();

    ctx.translate(offset, 115);
    ctx.rotate(swing * 0.55);

    ctx.fillStyle = a.trousers;

    this.roundRect(
      ctx, -15, 0, 30, 85, 10
    );

    ctx.fillStyle = a.shoes;

    this.roundRect(
      ctx, -20, 76, 40, 20, 8
    );

    ctx.restore();
  }

  drawBody(ctx, a) {
    ctx.fillStyle = a.shirt;

    ctx.beginPath();

    if (a.bodyShape === "slim") {
      ctx.roundRect(-38, -95, 76, 125, 24);
    } else if (a.bodyShape === "broad") {
      ctx.roundRect(-58, -100, 116, 135, 25);
    } else {
      ctx.roundRect(-46, -100, 92, 135, 25);
    }

    ctx.fill();

    // Clothing detail
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(0, -88);
    ctx.lineTo(0, 20);
    ctx.stroke();
  }

  drawArm(ctx, side, swing, a) {
    ctx.save();

    ctx.translate(side * 42, -70);
    ctx.rotate(side * 0.15 + swing * 0.45);

    ctx.strokeStyle = a.skin;
    ctx.lineWidth = 19;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 12, 45);
    ctx.lineTo(side * 8, 90);
    ctx.stroke();

    // Hands
    ctx.fillStyle = a.skin;
    ctx.beginPath();
    ctx.arc(side * 8, 94, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawHead(ctx, a) {
    ctx.save();

    ctx.translate(0, -145);

    // Neck
    ctx.fillStyle = a.skin;
    ctx.fillRect(-12, 35, 24, 28);

    // Face
    ctx.fillStyle = a.skin;

    ctx.beginPath();

    if (a.headShape === "square") {
      ctx.roundRect(-43, -48, 86, 94, 22);
    } else if (a.headShape === "oval") {
      ctx.ellipse(0, 0, 39, 53, 0, 0,
        Math.PI * 2);
    } else {
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
    }

    ctx.fill();

    // Ears
    ctx.beginPath();
    ctx.arc(-45, 5, 10, 0, Math.PI * 2);
    ctx.arc(45, 5, 10, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    this.drawHair(ctx, a);

    // Eyes
    ctx.fillStyle = a.eyes;

    ctx.beginPath();
    ctx.arc(-17, -5, 4, 0, Math.PI * 2);
    ctx.arc(17, -5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrows
    ctx.strokeStyle = a.hair;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(-27, -17);
    ctx.lineTo(-9, -19);
    ctx.moveTo(9, -19);
    ctx.lineTo(27, -17);
    ctx.stroke();

    // Nose
    ctx.strokeStyle = "rgba(90,45,35,0.45)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-3, 12);
    ctx.stroke();

    // Mouth expressions
    this.drawExpression(ctx);

    // Accessories
    if (a.accessory === "glasses") {
      ctx.strokeStyle = "#252525";
      ctx.lineWidth = 3;

      ctx.strokeRect(-31, -16, 25, 20);
      ctx.strokeRect(6, -16, 25, 20);
      ctx.beginPath();
      ctx.moveTo(-6, -7);
      ctx.lineTo(6, -7);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawHair(ctx, a) {
    ctx.fillStyle = a.hair;

    ctx.beginPath();

    if (a.hairStyle === "spiky") {
      ctx.moveTo(-43, -20);
      ctx.lineTo(-50, -55);
      ctx.lineTo(-25, -43);
      ctx.lineTo(-10, -70);
      ctx.lineTo(5, -43);
      ctx.lineTo(25, -65);
      ctx.lineTo(35, -35);
      ctx.lineTo(46, -42);
      ctx.lineTo(39, -5);
      ctx.lineTo(-43, -5);
    } else if (a.hairStyle === "curly") {
      for (let i = 0; i < 9; i++) {
        const angle = Math.PI + i * Math.PI / 8;
        const x = Math.cos(angle) * 40;
        const y = Math.sin(angle) * 38 - 8;

        ctx.moveTo(x + 13, y);
        ctx.arc(x, y, 13, 0, Math.PI * 2);
      }
    } else if (a.hairStyle === "short") {
      ctx.arc(0, -8, 45, Math.PI, 0);
      ctx.lineTo(42, -5);
      ctx.lineTo(-42, -5);
    } else {
      ctx.arc(0, -10, 48, Math.PI, 0);
      ctx.lineTo(45, 35);
      ctx.lineTo(35, 20);
      ctx.lineTo(-43, 35);
    }

    ctx.fill();
  }

  drawExpression(ctx) {
    ctx.strokeStyle = "#713d36";
    ctx.lineWidth = 3;

    ctx.beginPath();

    switch (this.expression) {
      case "happy":
        ctx.arc(0, 8, 14, 0, Math.PI);
        break;

      case "sad":
        ctx.arc(0, 22, 13, Math.PI, Math.PI * 2);
        break;

      case "surprised":
        ctx.fillStyle = "#713d36";
        ctx.beginPath();
        ctx.ellipse(0, 13, 7, 11, 0, 0,
          Math.PI * 2);
        ctx.fill();
        return;

      default:
        ctx.moveTo(-10, 12);
        ctx.lineTo(10, 12);
    }

    ctx.stroke();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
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

}

// Export
if (typeof module !== "undefined") {
  module.exports = { JarvisCharacter };
}
