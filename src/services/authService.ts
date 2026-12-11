import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthActionResult {
  user?: User;
  errorMessage?: string;
  needsEmailPasswordSetup?: boolean;
}

export function mapFirebaseAuthError(error: unknown): { message: string; needsSetup: boolean } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return {
        message: 'Email ini sudah terdaftar. Silakan masuk menggunakan akun yang sudah ada atau pakai email lain.',
        needsSetup: false,
      };
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return {
        message: 'Format email tidak valid atau kosong. Pastikan penulisan email sudah benar.',
        needsSetup: false,
      };
    case 'auth/weak-password':
      return {
        message: 'Password terlalu lemah. Gunakan minimal 6 karakter dengan kombinasi huruf dan angka.',
        needsSetup: false,
      };
    case 'auth/user-not-found':
      return {
        message: 'Email belum terdaftar di DompetSadar. Silakan daftar terlebih dahulu.',
        needsSetup: false,
      };
    case 'auth/user-disabled':
      return {
        message: 'Akun ini sedang dinonaktifkan. Hubungi pengelola proyek Firebase jika diperlukan.',
        needsSetup: false,
      };
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return {
        message: 'Email atau password tidak sesuai. Periksa kembali lalu coba lagi.',
        needsSetup: false,
      };
    case 'auth/too-many-requests':
      return {
        message: 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa menit sebelum mencoba lagi.',
        needsSetup: false,
      };
    case 'auth/network-request-failed':
      return {
        message: 'Koneksi internet bermasalah. Pastikan jaringan aktif lalu coba lagi.',
        needsSetup: false,
      };
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
      return {
        message: 'Konfigurasi domain tautan reset di Firebase Console belum mengizinkan domain aplikasi ini.',
        needsSetup: false,
      };
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return {
        message:
          'Metode login Email/Password belum diaktifkan di Firebase Authentication project ini. Pemilik proyek perlu mengaktifkan Email/Password di Firebase Console > Authentication > Sign-in method.',
        needsSetup: true,
      };
    default:
      return {
        message:
          error instanceof Error
            ? `Autentikasi gagal: ${error.message}`
            : 'Terjadi kesalahan saat memproses autentikasi.',
        needsSetup: false,
      };
  }
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<AuthActionResult> {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(credential.user, { displayName: name.trim() });
    }
    return { user: credential.user };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { errorMessage: mapped.message, needsEmailPasswordSetup: mapped.needsSetup };
  }
}

export async function loginWithEmail(email: string, password: string): Promise<AuthActionResult> {
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { user: credential.user };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { errorMessage: mapped.message, needsEmailPasswordSetup: mapped.needsSetup };
  }
}

export async function sendPasswordReset(
  email: string
): Promise<{ ok: boolean; message: string; needsSetup?: boolean }> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return {
      ok: false,
      message: 'Masukkan alamat email yang valid terlebih dahulu (contoh: nama@kampus.ac.id).',
    };
  }
  try {
    auth.languageCode = 'id';
    await sendPasswordResetEmail(auth, cleanEmail);
    return {
      ok: true,
      message: `Permintaan reset password dikirim ke ${cleanEmail}. Jika email tersebut terdaftar pada DompetSadar, buka kotak masuk, tab Promosi, atau folder Spam untuk mengikuti tautan atur ulang password.`,
    };
  } catch (error) {
    const mapped = mapFirebaseAuthError(error);
    return { ok: false, message: mapped.message, needsSetup: mapped.needsSetup };
  }
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}
