/* High-resolution HTML5 Canvas (2400x1700) Official Explorer Certificate Generator. */
window.PassportCertificate = (() => {
  const imageCache = {};

  function loadImg(src) {
    if (imageCache[src]) return Promise.resolve(imageCache[src]);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        imageCache[src] = img;
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawCornerStar(ctx, cx, cy, r, fill) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.36;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  function drawSeal(ctx, cx, cy, r, color, code, earned) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = earned ? color : "#e4dac3";
    ctx.fill();
    ctx.lineWidth = earned ? 6 : 3;
    ctx.strokeStyle = earned ? "#182032" : "#b8a98a";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 9, 0, Math.PI * 2);
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = earned ? "rgba(255,255,255,0.85)" : "#c9bc9f";
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = earned ? "#fffdf5" : "#8b7d64";
    ctx.font = `800 ${Math.round(r * 0.36)}px Fredoka, Nunito, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(earned ? "★" : code.replace("S0", "").replace("E", "·"), cx, cy - r * 0.14);
    ctx.font = `700 ${Math.round(r * 0.25)}px Nunito, sans-serif`;
    ctx.fillText(earned ? code : "NEXT", cx, cy + r * 0.28);
    ctx.restore();
  }

  async function render(canvas, { explorerName, rankTitle, stamps, civilizations, totalStars, academy }) {
    if (!canvas) return;
    const W = 2400;
    const H = 1700;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    // Warm antique parchment background
    const bg = ctx.createRadialGradient(W / 2, H / 2 - 80, 120, W / 2, H / 2, 1450);
    bg.addColorStop(0, "#fffdf5");
    bg.addColorStop(0.65, "#faf1db");
    bg.addColorStop(1, "#e8d7b0");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle compass watermark ring
    ctx.save();
    ctx.strokeStyle = "rgba(182, 122, 27, 0.09)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 40, 520, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 40, 470, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Ornate double border frame
    ctx.strokeStyle = "#182032";
    ctx.lineWidth = 24;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    ctx.strokeStyle = "#d99f2c";
    ctx.lineWidth = 10;
    ctx.strokeRect(92, 92, W - 184, H - 184);

    ctx.strokeStyle = "#182032";
    ctx.lineWidth = 3;
    ctx.strokeRect(116, 116, W - 232, H - 232);

    // Corner compass stars
    drawCornerStar(ctx, 116, 116, 38, "#f4be4a");
    drawCornerStar(ctx, W - 116, 116, 38, "#f4be4a");
    drawCornerStar(ctx, 116, H - 116, 38, "#f4be4a");
    drawCornerStar(ctx, W - 116, H - 116, 38, "#f4be4a");

    // Top Academy ribbon
    ctx.fillStyle = "#182032";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 470, 154, 940, 82, 41);
    ctx.fill();
    ctx.strokeStyle = "#f4be4a";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = "#f4be4a";
    ctx.font = "700 34px Fredoka, Nunito, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(academy.toUpperCase(), W / 2, 196);

    // Main title
    ctx.fillStyle = "#182032";
    ctx.font = "700 104px 'Fredoka', 'Baloo 2', sans-serif";
    ctx.fillText("Official Explorer Certificate", W / 2, 345);

    ctx.fillStyle = "#9f6b14";
    ctx.font = "800 36px 'Nunito', sans-serif";
    ctx.fillText("THIS PROUDLY CERTIFIES THAT", W / 2, 446);

    // Explorer Name
    const cleanName = (explorerName || "Young Explorer").trim() || "Young Explorer";
    ctx.fillStyle = "#206f6b";
    const nameSize = cleanName.length > 20 ? 96 : 122;
    ctx.font = `700 ${nameSize}px 'Fredoka', 'Baloo 2', sans-serif`;
    ctx.fillText(cleanName, W / 2, 578);

    // Golden underline beneath name
    ctx.strokeStyle = "#d99f2c";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 540, 650);
    ctx.lineTo(W / 2 + 540, 650);
    ctx.stroke();

    // Rank & achievement summary
    const earnedCount = Object.keys(stamps).length;
    ctx.fillStyle = "#2b221a";
    ctx.font = "700 42px Nunito, sans-serif";
    ctx.fillText("has officially achieved the Explorer Rank of", W / 2, 725);

    // Rank badge pill
    ctx.fillStyle = earnedCount === civilizations.length ? "#c98c24" : "#2fa49d";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 360, 770, 720, 96, 48);
    ctx.fill();
    ctx.strokeStyle = "#182032";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = "#fffdf5";
    ctx.font = "700 50px Fredoka, Nunito, sans-serif";
    ctx.fillText(`★  ${rankTitle.toUpperCase()}  ★`, W / 2, 820);

    ctx.fillStyle = "#3a2e22";
    ctx.font = "800 40px Nunito, sans-serif";
    ctx.fillText(
      `${earnedCount} / ${civilizations.length} Civilizations Verified  •  ${totalStars.toLocaleString()} Explorer Stars Earned`,
      W / 2,
      934
    );

    // Draw Leila & Flappy portraits on left & right
    const [leilaImg, flappyImg] = await Promise.all([
      loadImg("assets/heroes/leila.png"),
      loadImg("assets/heroes/flappy.png"),
    ]);

    if (leilaImg) {
      const targetH = 520;
      const targetW = (leilaImg.width / leilaImg.height) * targetH;
      ctx.drawImage(leilaImg, 210, 460, targetW, targetH);
    }
    if (flappyImg) {
      const targetH = 340;
      const targetW = (flappyImg.width / flappyImg.height) * targetH;
      ctx.drawImage(flappyImg, W - 210 - targetW, 600, targetW, targetH);
    }

    // Center golden embossed medallion seal
    const sealX = W / 2;
    const sealY = 1098;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sealX, sealY, 102, 0, Math.PI * 2);
    ctx.fillStyle = "#f4be4a";
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#182032";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sealX, sealY, 84, 0, Math.PI * 2);
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fffdf5";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#182032";
    ctx.font = "800 28px Fredoka, Nunito, sans-serif";
    ctx.fillText("OFFICIAL", sealX, sealY - 22);
    ctx.font = "700 36px Fredoka, Nunito, sans-serif";
    ctx.fillText("SEAL", sealX, sealY + 18);
    ctx.restore();

    // Signature lines flanking seal
    const today = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    ctx.strokeStyle = "#182032";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(430, 1138);
    ctx.lineTo(960, 1138);
    ctx.moveTo(1440, 1138);
    ctx.lineTo(1970, 1138);
    ctx.stroke();

    ctx.fillStyle = "#182032";
    ctx.font = "700 34px Fredoka, Nunito, sans-serif";
    ctx.fillText("Leila & Flappy", 695, 1106);
    ctx.fillText(today, 1705, 1106);

    ctx.fillStyle = "#6b5c4a";
    ctx.font = "700 24px Nunito, sans-serif";
    ctx.fillText("Time-Travel Hosts & Academy Directors", 695, 1172);
    ctx.fillText("Date Certified", 1705, 1172);

    // Bottom 15-civilization medallion ribbon
    ctx.fillStyle = "#182032";
    ctx.beginPath();
    ctx.roundRect(156, 1266, W - 312, 238, 32);
    ctx.fill();
    ctx.strokeStyle = "#d99f2c";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = "#f4be4a";
    ctx.font = "800 26px Fredoka, Nunito, sans-serif";
    ctx.fillText("GLOBAL CIVILIZATION PASSPORT SEALS (SEASONS 1–3)", W / 2, 1308);

    const startX = 250;
    const stepX = (W - 500) / (civilizations.length - 1);
    civilizations.forEach((civ, i) => {
      const earned = Boolean(stamps[civ.id]);
      drawSeal(ctx, startX + i * stepX, 1412, 52, civ.color, civ.code, earned);
    });
  }

  return { render };
})();
