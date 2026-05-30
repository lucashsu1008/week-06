'use client';

import React, { useState, useEffect, useRef } from 'react';
import styles from './page.module.css';

// TypeScript interfaces
interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  date: string;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  color: string;
}

interface Laser {
  x: number;
  y: number;
  width: number;
  height: number;
  dy: number;
  color: string;
  isFromPlayer: boolean;
}

interface Enemy {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'commander' | 'beetle' | 'drone';
  points: number;
  row: number;
  col: number;
  isExploding: boolean;
  explodeTimer: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  decay: number;
}

export default function GalagaGame() {
  // Game states: MENU, PLAYING, GAMEOVER, LEADERBOARD
  const [gameState, setGameState] = useState<'MENU' | 'PLAYING' | 'GAMEOVER' | 'LEADERBOARD'>('MENU');
  
  // Scoring and forms
  const [gameScore, setGameScore] = useState<number>(0);
  const [playerNameInput, setPlayerNameInput] = useState<string>('');
  const [playerScoreInput, setPlayerScoreInput] = useState<string>('0');
  
  // Leaderboard data
  const [leaderboard, setLeaderboard] = useState<ScoreEntry[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState<boolean>(false);
  
  // Canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Running references for game loop to avoid React closure issues
  const stateRef = useRef({
    gameState: 'MENU',
    score: 0,
    wave: 1,
    lives: 3,
    highScore: 0,
    waveBannerTimer: 0,
  });

  // Synthesizer Audio Effects using Web Audio API
  const playSound = (type: 'laser' | 'enemyLaser' | 'explosion' | 'gameover' | 'wave') => {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    
    try {
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      const now = ctx.currentTime;
      
      if (type === 'laser') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.15);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === 'enemyLaser') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(450, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.22);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (type === 'explosion') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.linearRampToValueAtTime(20, now + 0.35);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'gameover') {
        const notes = [330.00, 311.13, 293.66, 220.00]; // E4, D#4, D4, A3
        notes.forEach((freq, idx) => {
          const nOsc = ctx.createOscillator();
          const nGain = ctx.createGain();
          nOsc.connect(nGain);
          nGain.connect(ctx.destination);
          nOsc.type = 'sawtooth';
          nOsc.frequency.setValueAtTime(freq, now + idx * 0.16);
          nGain.gain.setValueAtTime(0.12, now + idx * 0.16);
          nGain.gain.linearRampToValueAtTime(0.01, now + (idx + 1) * 0.16);
          nOsc.start(now + idx * 0.16);
          nOsc.stop(now + (idx + 1) * 0.16);
        });
      } else if (type === 'wave') {
        const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
        notes.forEach((freq, idx) => {
          const nOsc = ctx.createOscillator();
          const nGain = ctx.createGain();
          nOsc.connect(nGain);
          nGain.connect(ctx.destination);
          nOsc.type = 'sine';
          nOsc.frequency.setValueAtTime(freq, now + idx * 0.1);
          nGain.gain.setValueAtTime(0.15, now + idx * 0.1);
          nGain.gain.linearRampToValueAtTime(0.01, now + (idx + 1) * 0.1);
          nOsc.start(now + idx * 0.1);
          nOsc.stop(now + (idx + 1) * 0.1);
        });
      }
    } catch (e) {
      console.warn('AudioContext failed to initialize:', e);
    }
  };

  // Sync React state to stateRef for use in canvas loops
  useEffect(() => {
    stateRef.current.gameState = gameState;
  }, [gameState]);

  // Fetch leaderboard initially
  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    setIsLeaderboardLoading(true);
    try {
      const res = await fetch('/api/scores');
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data);
        if (data.length > 0) {
          // Pre-fill local highscore display
          stateRef.current.highScore = data[0].score;
        }
      }
    } catch (error) {
      console.error('Error fetching scores:', error);
    } finally {
      setIsLeaderboardLoading(false);
    }
  };

  const handleStartGame = () => {
    // Lazy Audio Activation
    playSound('wave');
    
    // Reset state variables
    setGameScore(0);
    stateRef.current.score = 0;
    stateRef.current.wave = 1;
    stateRef.current.lives = 3;
    stateRef.current.waveBannerTimer = 90; // Frame duration for WAVE Banner

    setGameState('PLAYING');
  };

  const handleGoToLeaderboard = () => {
    fetchLeaderboard();
    setGameState('LEADERBOARD');
  };

  const handleGoToMenu = () => {
    setGameState('MENU');
  };

  // Submit high score API handler
  const handleScoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerNameInput.trim()) return;

    setIsSubmitting(true);
    try {
      const submissionScore = parseInt(playerScoreInput, 10) || 0;
      const res = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: playerNameInput.trim().toUpperCase(),
          score: submissionScore,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data.leaderboard);
        setPlayerNameInput('');
        setGameState('LEADERBOARD');
      } else {
        const errorData = await res.json();
        alert(`Error submitting score: ${errorData.error}`);
      }
    } catch (error) {
      console.error('Submission failed:', error);
      alert('Failed to submit score. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Game loop engine
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Hardcode canvas resolution for high-quality vintage scaling
    canvas.width = 600;
    canvas.height = 800;

    let animationId: number;

    // Game variables
    const player = {
      x: canvas.width / 2 - 25,
      y: canvas.height - 70,
      width: 50,
      height: 45,
      speed: 7,
      isExploding: false,
      explodeTimer: 0,
      invincibilityTimer: 120, // 2 seconds at 60fps
    };

    let lasers: Laser[] = [];
    let enemies: Enemy[] = [];
    let particles: Particle[] = [];
    
    // Background starfield parallax
    const starfield: Star[] = Array.from({ length: 60 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      speed: 0.5 + Math.random() * 2,
      size: 1 + Math.random() * 2,
      color: Math.random() > 0.7 ? '#a9a2d3' : '#ffffff',
    }));

    // Keyboard states
    const keys: { [key: string]: boolean } = {};
    let lastShotTime = 0;
    const shotCooldown = 280; // Player firing interval ms
    let enemyDirection = 1; // 1 = Right, -1 = Left
    let enemySpeed = 1.0;
    let enemyShootCooldown = 1500; // ms
    let lastEnemyShotTime = 0;

    // Interactive mouse / touch tracking
    let pointerX: number | null = null;

    // Generate specific grid of enemies
    const spawnEnemyGrid = (wave: number) => {
      enemies = [];
      const rows = 5;
      const cols = 8;
      const startX = 60;
      const startY = 120;
      const spacingX = 60;
      const spacingY = 50;

      enemySpeed = 0.9 + wave * 0.22;
      enemyShootCooldown = Math.max(500, 1600 - wave * 180);

      let enemyId = 0;
      for (let r = 0; r < rows; r++) {
        let type: 'commander' | 'beetle' | 'drone' = 'drone';
        let points = 50;

        if (r === 0) {
          type = 'commander';
          points = 150;
        } else if (r === 1 || r === 2) {
          type = 'beetle';
          points = 100;
        }

        for (let c = 0; c < cols; c++) {
          enemies.push({
            id: enemyId++,
            x: startX + c * spacingX,
            y: startY + r * spacingY,
            width: 40,
            height: 35,
            type,
            points,
            row: r,
            col: c,
            isExploding: false,
            explodeTimer: 0,
          });
        }
      }
    };

    // Initialize first wave
    spawnEnemyGrid(stateRef.current.wave);

    // Event listeners
    const handleKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault(); // Stop page scrolling
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      // Calculate normalized X relative to canvas dimensions
      pointerX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const now = Date.now();
      if (now - lastShotTime > shotCooldown && !player.isExploding) {
        lasers.push({
          x: player.x + player.width / 2 - 2.5,
          y: player.y - 12,
          width: 5,
          height: 18,
          dy: -12,
          color: '#00f2fe',
          isFromPlayer: true,
        });
        playSound('laser');
        lastShotTime = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);

    // Particle generator
    const createExplosion = (x: number, y: number, color: string) => {
      playSound('explosion');
      const numParticles = 18;
      for (let i = 0; i < numParticles; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4.5;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          size: 2 + Math.random() * 3,
          alpha: 1.0,
          decay: 0.02 + Math.random() * 0.03,
        });
      }
    };

    // Bounding Box collision checker
    const checkCollision = (rect1: { x: number; y: number; width: number; height: number }, rect2: { x: number; y: number; width: number; height: number }) => {
      return (
        rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y
      );
    };

    // Main animation loop
    const tick = () => {
      if (stateRef.current.gameState !== 'PLAYING') return;

      // 1. CLEAR CANVAS
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 2. DRAW STARFIELD
      ctx.shadowBlur = 0;
      starfield.forEach((star) => {
        star.y += star.speed;
        if (star.y > canvas.height) {
          star.y = 0;
          star.x = Math.random() * canvas.width;
        }
        ctx.fillStyle = star.color;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      });

      // 3. WAVES MANAGEMENT / NEXT WAVE SPAWNING
      const activeEnemies = enemies.filter((e) => !e.isExploding);
      if (activeEnemies.length === 0 && enemies.every((e) => e.isExploding ? e.explodeTimer <= 0 : false)) {
        stateRef.current.wave += 1;
        stateRef.current.waveBannerTimer = 95;
        playSound('wave');
        spawnEnemyGrid(stateRef.current.wave);
      }

      // 4. DRAW WAVE BANNER TEXT
      if (stateRef.current.waveBannerTimer > 0) {
        stateRef.current.waveBannerTimer--;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ffef00';
        ctx.font = '24px "Press Start 2P"';
        ctx.fillStyle = '#ffef00';
        ctx.textAlign = 'center';
        ctx.fillText(`WAVE ${stateRef.current.wave}`, canvas.width / 2, canvas.height / 2 - 20);
        ctx.font = '12px "Press Start 2P"';
        ctx.fillStyle = '#00f2fe';
        ctx.shadowColor = '#00f2fe';
        ctx.fillText('PREPARE FOR BATTLE!', canvas.width / 2, canvas.height / 2 + 20);
        ctx.textAlign = 'left'; // Reset
      }

      // 5. UPDATE PLAYER CONTROLS
      if (!player.isExploding) {
        // Keyboard controls
        if (keys['ArrowLeft'] || keys['KeyA']) {
          player.x = Math.max(10, player.x - player.speed);
        }
        if (keys['ArrowRight'] || keys['KeyD']) {
          player.x = Math.min(canvas.width - player.width - 10, player.x + player.speed);
        }

        // Pointer controls (Mouse/Touch overrides key positioning slightly for high usability)
        if (pointerX !== null) {
          const targetX = pointerX - player.width / 2;
          // Smoothly interpolate to pointer position
          player.x += (targetX - player.x) * 0.25;
          player.x = Math.max(10, Math.min(canvas.width - player.width - 10, player.x));
        }

        // Shooting keys
        if (keys['Space']) {
          const now = Date.now();
          if (now - lastShotTime > shotCooldown) {
            lasers.push({
              x: player.x + player.width / 2 - 2.5,
              y: player.y - 12,
              width: 5,
              height: 18,
              dy: -12,
              color: '#00f2fe',
              isFromPlayer: true,
            });
            playSound('laser');
            lastShotTime = now;
          }
        }

        // Update player invincibility
        if (player.invincibilityTimer > 0) {
          player.invincibilityTimer--;
        }
      } else {
        // Player exploding sequence
        player.explodeTimer--;
        if (player.explodeTimer <= 0) {
          player.isExploding = false;
          
          if (stateRef.current.lives > 0) {
            // Respawn
            player.x = canvas.width / 2 - 25;
            player.y = canvas.height - 70;
            player.invincibilityTimer = 120; // 2 seconds invincibility
          } else {
            // Game Over trigger
            playSound('gameover');
            setGameScore(stateRef.current.score);
            setPlayerScoreInput(stateRef.current.score.toString());
            setGameState('GAMEOVER');
            return;
          }
        }
      }

      // 6. DRAW PLAYER SHIP
      if (!player.isExploding) {
        // Flash ship if invincible
        const shouldDraw = player.invincibilityTimer === 0 || Math.floor(player.invincibilityTimer / 5) % 2 === 0;

        if (shouldDraw) {
          ctx.save();
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#00f2fe';
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#00f2fe';
          ctx.lineWidth = 2.5;

          // Draw futuristic retro fighter
          ctx.beginPath();
          ctx.moveTo(player.x + player.width / 2, player.y); // Nose
          ctx.lineTo(player.x + 8, player.y + player.height - 10);
          ctx.lineTo(player.x + 2, player.y + player.height); // Wing tip left
          ctx.lineTo(player.x + player.width - 2, player.y + player.height); // Wing tip right
          ctx.lineTo(player.x + player.width - 8, player.y + player.height - 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Core reactor glowing jewel
          ctx.fillStyle = '#00f2fe';
          ctx.beginPath();
          ctx.arc(player.x + player.width / 2, player.y + player.height - 15, 4, 0, Math.PI * 2);
          ctx.fill();

          // Animated thruster flame
          if (Math.random() > 0.25) {
            ctx.shadowColor = '#ff3b30';
            ctx.fillStyle = Math.random() > 0.5 ? '#ff9500' : '#ffef00';
            ctx.beginPath();
            ctx.moveTo(player.x + player.width / 2 - 5, player.y + player.height);
            ctx.lineTo(player.x + player.width / 2, player.y + player.height + 15 + Math.random() * 12);
            ctx.lineTo(player.x + player.width / 2 + 5, player.y + player.height);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 7. DRAW ENEMIES
      let edgeReached = false;
      const activeEnemyList = enemies.filter((e) => !e.isExploding);

      activeEnemyList.forEach((enemy) => {
        // Move horizontal
        enemy.x += enemySpeed * enemyDirection;
        if (enemy.x <= 15 || enemy.x + enemy.width >= canvas.width - 15) {
          edgeReached = true;
        }
      });

      if (edgeReached) {
        enemyDirection *= -1;
        // Shift down slightly
        enemies.forEach((enemy) => {
          enemy.y += 18;
          
          // Collision: If enemies descend to player line, instant Game Over
          if (!enemy.isExploding && enemy.y + enemy.height >= player.y && !player.isExploding) {
            stateRef.current.lives = 0;
            player.isExploding = true;
            player.explodeTimer = 60;
            createExplosion(player.x + player.width / 2, player.y + player.height / 2, '#00f2fe');
          }
        });
      }

      const timeSeed = Date.now() * 0.007;
      enemies.forEach((enemy) => {
        if (enemy.isExploding) {
          enemy.explodeTimer--;
          return;
        }

        ctx.save();
        ctx.lineWidth = 2;

        const wingsOsc = Math.sin(timeSeed + enemy.col) * 6;

        if (enemy.type === 'commander') {
          // commander: Glowing pink insect
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#ff007f';
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#ff007f';

          // Body core
          ctx.beginPath();
          ctx.arc(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2 + 2, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Insect head & antennae
          ctx.beginPath();
          ctx.arc(enemy.x + enemy.width / 2, enemy.y + 10, 4, 0, Math.PI * 2);
          ctx.moveTo(enemy.x + enemy.width / 2 - 2, enemy.y + 6);
          ctx.lineTo(enemy.x + enemy.width / 2 - 8, enemy.y + 1);
          ctx.moveTo(enemy.x + enemy.width / 2 + 2, enemy.y + 6);
          ctx.lineTo(enemy.x + enemy.width / 2 + 8, enemy.y + 1);
          ctx.stroke();

          // Insect wings / mandibles
          ctx.beginPath();
          ctx.moveTo(enemy.x + enemy.width / 2 - 7, enemy.y + enemy.height / 2);
          ctx.lineTo(enemy.x + 3 - wingsOsc, enemy.y + 8);
          ctx.lineTo(enemy.x + enemy.width / 2 - 3, enemy.y + enemy.height - 5);
          
          ctx.moveTo(enemy.x + enemy.width / 2 + 7, enemy.y + enemy.height / 2);
          ctx.lineTo(enemy.x + enemy.width - 3 + wingsOsc, enemy.y + 8);
          ctx.lineTo(enemy.x + enemy.width / 2 + 3, enemy.y + enemy.height - 5);
          ctx.stroke();
        } else if (enemy.type === 'beetle') {
          // beetle: neon green beetle ship
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#39ff14';
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#39ff14';

          // Outer shell
          ctx.beginPath();
          ctx.rect(enemy.x + 8, enemy.y + 10, enemy.width - 16, 15);
          ctx.fill();
          ctx.stroke();

          // Spiky mechanical horns
          ctx.beginPath();
          ctx.moveTo(enemy.x + 8, enemy.y + 10);
          ctx.lineTo(enemy.x + 2, enemy.y + 2 - wingsOsc / 2);
          ctx.lineTo(enemy.x + 14, enemy.y + 10);

          ctx.moveTo(enemy.x + enemy.width - 8, enemy.y + 10);
          ctx.lineTo(enemy.x + enemy.width - 2, enemy.y + 2 - wingsOsc / 2);
          ctx.lineTo(enemy.x + enemy.width - 14, enemy.y + 10);
          ctx.stroke();

          // Bottom thrusters
          ctx.fillStyle = '#39ff14';
          ctx.fillRect(enemy.x + enemy.width / 2 - 3, enemy.y + 25, 6, 4);
        } else {
          // drone: Glowing yellow drone
          ctx.shadowBlur = 8;
          ctx.shadowColor = '#ffef00';
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#ffef00';

          // Spherical shape
          ctx.beginPath();
          ctx.arc(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Sideway solar array shields
          ctx.beginPath();
          ctx.moveTo(enemy.x + enemy.width / 2 - 7, enemy.y + enemy.height / 2);
          ctx.lineTo(enemy.x + 2, enemy.y + enemy.height / 2 - wingsOsc / 1.5);
          ctx.moveTo(enemy.x + enemy.width / 2 + 7, enemy.y + enemy.height / 2);
          ctx.lineTo(enemy.x + enemy.width - 2, enemy.y + enemy.height / 2 + wingsOsc / 1.5);
          ctx.stroke();
        }
        ctx.restore();
      });

      // 8. AUTOMATIC ENEMY SHOOTING
      const now = Date.now();
      if (now - lastEnemyShotTime > enemyShootCooldown && activeEnemyList.length > 0) {
        // Randomly pick an front-row active enemy
        const randomEnemy = activeEnemyList[Math.floor(Math.random() * activeEnemyList.length)];
        lasers.push({
          x: randomEnemy.x + randomEnemy.width / 2 - 2.5,
          y: randomEnemy.y + randomEnemy.height + 5,
          width: 5,
          height: 18,
          dy: 5.5 + stateRef.current.wave * 0.4, // speed scaling with waves
          color: '#ff3b30',
          isFromPlayer: false,
        });
        playSound('enemyLaser');
        lastEnemyShotTime = now;
      }

      // 9. UPDATE AND DRAW LASERS
      lasers = lasers.filter((laser) => {
        // Move laser
        laser.y += laser.dy;

        // Check boundary limits
        if (laser.y < 0 || laser.y > canvas.height) {
          return false;
        }

        // Draw laser
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = laser.color;
        ctx.fillStyle = laser.color;
        ctx.fillRect(laser.x, laser.y, laser.width, laser.height);
        ctx.restore();

        // Check collision based on owner
        if (laser.isFromPlayer) {
          // Player laser hitting enemies
          for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (!enemy.isExploding && checkCollision(laser, enemy)) {
              enemy.isExploding = true;
              enemy.explodeTimer = 15; // explode frames
              createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, ctx.shadowColor);
              stateRef.current.score += enemy.points;
              return false; // Remove laser
            }
          }
        } else {
          // Enemy laser hitting player
          if (!player.isExploding && player.invincibilityTimer === 0 && checkCollision(laser, player)) {
            stateRef.current.lives--;
            player.isExploding = true;
            player.explodeTimer = 70;
            createExplosion(player.x + player.width / 2, player.y + player.height / 2, '#00f2fe');
            return false; // Remove laser
          }
        }

        return true;
      });

      // 10. PARTICLES ANIMATION
      particles = particles.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0) return false;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.shadowBlur = 6;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
        ctx.restore();
        return true;
      });

      // 11. HUD / GAME STATS ON TOP OF CANVAS
      ctx.shadowBlur = 0;
      ctx.font = '10px "Press Start 2P"';
      ctx.fillStyle = '#a9a2d3';
      ctx.fillText('SCORE', 20, 30);
      ctx.fillText('HIGH SCORE', canvas.width / 2 - 60, 30);
      ctx.fillText('WAVE', canvas.width - 90, 30);

      ctx.fillStyle = '#00f2fe';
      ctx.font = '14px "Press Start 2P"';
      ctx.fillText(stateRef.current.score.toString().padStart(6, '0'), 20, 50);
      
      const maxScore = Math.max(stateRef.current.score, stateRef.current.highScore);
      ctx.fillStyle = '#ffef00';
      ctx.fillText(maxScore.toString().padStart(6, '0'), canvas.width / 2 - 60, 50);

      ctx.fillStyle = '#ff007f';
      ctx.fillText(stateRef.current.wave.toString().padStart(2, '0'), canvas.width - 60, 50);

      // Lives indicator (drawn as little spaceship icons)
      for (let l = 0; l < stateRef.current.lives; l++) {
        ctx.save();
        ctx.fillStyle = '#00f2fe';
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#00f2fe';
        const lx = 20 + l * 25;
        const ly = canvas.height - 25;
        
        ctx.beginPath();
        ctx.moveTo(lx + 8, ly);
        ctx.lineTo(lx + 1, ly + 14);
        ctx.lineTo(lx + 15, ly + 14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 12. RUN THE LOOP ON NEXT FRAME
      animationId = requestAnimationFrame(tick);
    };

    // Begin looping
    animationId = requestAnimationFrame(tick);

    // CLEANUP
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
    };
  }, [gameState]);

  return (
    <main className={styles.container}>
      <div className={styles.ambientGlow}></div>
      <div className={styles.ambientGlowRight}></div>

      <div className={styles.gameWrapper}>
        <header className={styles.header}>
          <h1 className={styles.title}>GALAGA</h1>
          <p className={styles.subtitle}>小蜜蜂太空射擊戰</p>
        </header>

        {/* Console Box Framing the Game */}
        <section className={styles.gameCard}>
          <div className={styles.crtOverlay}></div>

          {/* GAME STATE: MENU */}
          {gameState === 'MENU' && (
            <div className={styles.screenOverlay}>
              <div className={styles.menuPanel}>
                <div className={styles.menuLogo}>
                  <svg className={styles.menuShipSvg} viewBox="0 0 100 100">
                    <polygon points="50,15 20,80 35,70 50,85 65,70 80,80" />
                    <circle cx="50" cy="55" r="8" fill="#ff007f" />
                  </svg>
                </div>
                
                <div className={styles.menuInstructions}>
                  <p>🎮 遊戲控制方式：</p>
                  <p>← / → 方向鍵 或 <span className={styles.keyHighlight}>A / D</span> 鍵移動</p>
                  <p>空白鍵 (<span className={styles.keyHighlight}>Space</span>) 進行射擊</p>
                  <p>✨ 行動裝置與滑鼠支援：</p>
                  <p>在畫面上<span className={styles.keyHighlight}>左右滑動</span>移動戰機</p>
                  <p><span className={styles.keyHighlight}>點擊畫面</span>即可自動發射雷射</p>
                </div>

                <button className={styles.btn + ' ' + styles.btnPrimary} onClick={handleStartGame}>
                  開始遊戲 START
                </button>
                <button className={styles.btn + ' ' + styles.btnSecondary} onClick={handleGoToLeaderboard}>
                  觀看排行榜 LEADERBOARD
                </button>
              </div>
            </div>
          )}

          {/* GAME STATE: PLAYING */}
          {gameState === 'PLAYING' && (
            <canvas ref={canvasRef} className={styles.canvas}></canvas>
          )}

          {/* GAME STATE: GAMEOVER */}
          {gameState === 'GAMEOVER' && (
            <div className={styles.screenOverlay}>
              <div className={styles.gameOverPanel}>
                <h2 className={styles.gameOverTitle}>GAME OVER</h2>
                
                <div className={styles.scoreReveal}>
                  <span className={styles.scoreLabel}>最終得分 FINAL SCORE</span>
                  <span className={styles.scoreValue}>{gameScore}</span>
                </div>

                <form className={styles.scoreForm} onSubmit={handleScoreSubmit}>
                  <div>
                    <label htmlFor="playerName" className={styles.formLabel}>玩家名稱 PLAYER NAME</label>
                    <div className={styles.inputWrapper}>
                      <input
                        id="playerName"
                        type="text"
                        placeholder="輸入三位英文字母"
                        maxLength={12}
                        value={playerNameInput}
                        onChange={(e) => setPlayerNameInput(e.target.value)}
                        className={styles.nameInput}
                        required
                        disabled={isSubmitting}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="playerScore" className={styles.formLabel}>確認送出分數 SCORE</label>
                    <div className={styles.inputWrapper}>
                      <input
                        id="playerScore"
                        type="number"
                        min="0"
                        value={playerScoreInput}
                        onChange={(e) => setPlayerScoreInput(e.target.value)}
                        className={styles.nameInput}
                        required
                        disabled={isSubmitting}
                      />
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    className={styles.btn + ' ' + styles.btnSubmit}
                    disabled={isSubmitting || !playerNameInput.trim()}
                  >
                    {isSubmitting ? '送出中...' : '送出成績 SUBMIT'}
                  </button>
                </form>

                <button 
                  className={styles.btn + ' ' + styles.btnSecondary} 
                  onClick={handleStartGame}
                  disabled={isSubmitting}
                >
                  再玩一次 PLAY AGAIN
                </button>
              </div>
            </div>
          )}

          {/* GAME STATE: LEADERBOARD */}
          {gameState === 'LEADERBOARD' && (
            <div className={styles.screenOverlay}>
              <div className={styles.leaderboardPanel}>
                <h2 className={styles.leaderboardTitle}>🏆 HIGH SCORE RANKINGS</h2>

                <div className={styles.leaderboardTableContainer}>
                  {isLeaderboardLoading ? (
                    <div className={styles.loadingSpinner}>
                      <div className={styles.spinnerRing}></div>
                      <span>下載排行榜中...</span>
                    </div>
                  ) : leaderboard.length === 0 ? (
                    <p className={styles.noScores}>尚無排名紀錄，快來搶下第一名！</p>
                  ) : (
                    <table className={styles.table}>
                      <thead className={styles.tableHeader}>
                        <tr>
                          <th className={styles.th}>RANK</th>
                          <th className={styles.th}>NAME</th>
                          <th className={styles.th + ' ' + styles.thAlignRight}>SCORE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaderboard.slice(0, 10).map((entry, index) => {
                          const isTop3 = index < 3;
                          const rankClass = isTop3 ? styles[`topRank${index + 1}`] : '';
                          
                          return (
                            <tr key={entry.id} className={styles.row}>
                              <td className={styles.td + ' ' + styles.rankTd + ' ' + rankClass}>
                                {index + 1}
                              </td>
                              <td className={styles.td}>{entry.name}</td>
                              <td className={styles.td + ' ' + styles.tdAlignRight}>{entry.score}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className={styles.btnRow}>
                  <button className={styles.btn + ' ' + styles.btnPrimary} onClick={handleStartGame}>
                    PLAY
                  </button>
                  <button className={styles.btn + ' ' + styles.btnSecondary} onClick={handleGoToMenu}>
                    MENU
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <footer className={styles.footer}>
          <p>© 2026 Space Arcade Studio. Powered by Next.js & Canvas.</p>
          <p>移動戰機來躲避敵機與雷射，消滅所有小蜜蜂！</p>
        </footer>
      </div>
    </main>
  );
}
