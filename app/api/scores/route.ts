import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Force dynamic rendering to prevent Next.js from caching score data
export const dynamic = 'force-dynamic';

const filePath = path.join(process.cwd(), 'data', 'scores.json');

// Interface for score entries
interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  date: string;
}

// Helper function to read scores safely
function readScores(): ScoreEntry[] {
  try {
    if (!fs.existsSync(filePath)) {
      // Ensure the directory exists
      const dirPath = path.dirname(filePath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
      // Write an empty array initially
      fs.writeFileSync(filePath, JSON.stringify([], null, 2));
      return [];
    }
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data) as ScoreEntry[];
  } catch (error) {
    console.error('Error reading scores:', error);
    return [];
  }
}

// Helper function to write scores safely
function writeScores(scores: ScoreEntry[]): boolean {
  try {
    const dirPath = path.dirname(filePath);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(scores, null, 2));
    return true;
  } catch (error) {
    console.error('Error writing scores:', error);
    return false;
  }
}

// GET handler to retrieve leaderboard
export async function GET() {
  const scores = readScores();
  
  // Sort scores by score descending, then by date descending
  const sortedScores = [...scores].sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  return NextResponse.json(sortedScores, {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    },
  });
}

// POST handler to submit a score
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, score } = body;

    // Validation
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const cleanName = name.trim().toUpperCase().substring(0, 12); // Limit name to 12 chars
    const numericScore = Number(score);

    if (isNaN(numericScore) || numericScore < 0) {
      return NextResponse.json({ error: 'Invalid score' }, { status: 400 });
    }

    const scores = readScores();
    
    // Create new entry
    const newEntry: ScoreEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: cleanName,
      score: numericScore,
      date: new Date().toISOString(),
    };

    scores.push(newEntry);

    // Sort: highest score first, then newest first
    const sortedScores = scores.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    // Keep top 100 entries to prevent infinite growth
    const topScores = sortedScores.slice(0, 100);

    const success = writeScores(topScores);
    if (!success) {
      return NextResponse.json({ error: 'Failed to write score to database' }, { status: 500 });
    }

    return NextResponse.json({
      message: 'Score submitted successfully!',
      entry: newEntry,
      leaderboard: topScores,
    });
  } catch (error) {
    console.error('Error handling POST score:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
