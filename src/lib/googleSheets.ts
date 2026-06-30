import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/drive.file');

// In-memory token cache
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export const initAuthListener = (
  onAuthSuccess: (user: User, token: string) => void,
  onAuthFailure: () => void
) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess(user, cachedAccessToken);
      } else {
        // If user is logged in but token is not in-memory (e.g., page refresh),
        // we prompt them to sign in again to get the token or try to handle gracefully.
        onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isSigningIn) return null;
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('구글 인증에서 Access Token을 획득하지 못했습니다.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('구글 로그인 오류:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const googleSignOut = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

export const getCachedToken = (): string | null => {
  return cachedAccessToken;
};

// --- Google Sheets API functions ---

export interface SyncData {
  seriesName: string;
  sheetName: string;
  totalPlannedMinutes: number;
  remainingMinutes: number;
  overallProgress: number;
  steps: {
    name: string;
    durationMinutes: number;
    progress: number;
  }[];
}

/**
 * Creates a new Google Spreadsheet and sets up the headers.
 */
export const createSyncSpreadsheet = async (accessToken: string, title: string): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> => {
  const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: {
        title: title || 'TOONFLOW PRO - 마감 일정 및 진척도 로그'
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`스프레드시트 생성 실패: ${errText}`);
  }

  const data = await response.json();
  const spreadsheetId = data.spreadsheetId;
  const spreadsheetUrl = data.spreadsheetUrl;

  // Add Headers to the first sheet
  await setupSheetHeaders(accessToken, spreadsheetId);

  return { spreadsheetId, spreadsheetUrl };
};

/**
 * Sets up headers for the spreadsheet
 */
const setupSheetHeaders = async (accessToken: string, spreadsheetId: string) => {
  const headers = [
    '기록 일시 (Timestamp)',
    '작품명 (Series)',
    '회차명 (Sheet)',
    '총 계획 시간 (분)',
    '남은 시간 (분)',
    '전체 진척도 (%)',
    '세부 작업 단계',
    '단계 소요 시간 (분)',
    '단계 완성도 (%)',
    '기록 주체 (User)'
  ];

  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/A1:J1?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        range: 'A1:J1',
        majorDimension: 'ROWS',
        values: [headers]
      })
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    console.error('헤더 추가 실패:', errText);
  }
};

/**
 * Appends current progress status to the spreadsheet
 */
export const appendSyncData = async (
  accessToken: string,
  spreadsheetId: string,
  syncData: SyncData,
  userEmail: string
): Promise<void> => {
  const timestamp = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
  
  // Format rows: one row per step to make it easily filterable and clear
  const rows = syncData.steps.map(step => [
    timestamp,
    syncData.seriesName,
    syncData.sheetName,
    syncData.totalPlannedMinutes,
    syncData.remainingMinutes,
    `${syncData.overallProgress}%`,
    step.name,
    step.durationMinutes,
    `${step.progress}%`,
    userEmail
  ]);

  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/A1:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        range: 'A1',
        majorDimension: 'ROWS',
        values: rows
      })
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`데이터 전송 실패: ${errText}`);
  }
};
