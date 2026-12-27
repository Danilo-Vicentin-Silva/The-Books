import type { StudioBackupPayload } from '@/types/studio'

export const DEFAULT_DRIVE_FOLDER_NAME = 'TheBooks Studio Backups'
export const DRIVE_SYNC_FILE_NAME = 'thebooks-arca-sync-latest.json'
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3'
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'
const FOLDER_MIME = 'application/vnd.google-apps.folder'
const SESSION_STORAGE_KEY = 'thebooks:driveSession:v1'

export interface DriveBackupMeta {
  id: string
  name: string
  modifiedTime: string
  sizeBytes: number
}

export type DriveConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'syncing'
  | 'error'

export interface DriveSessionSnapshot {
  status: DriveConnectionStatus
  connected: boolean
  folderId: string | null
  folderName: string
  remoteMeta: DriveBackupMeta | null
  accountEmail: string | null
  accountName: string | null
  expiresAt: number | null
  lastError: string | null
}

interface PersistedDriveSession {
  accessToken: string
  expiresAt: number
  folderId: string | null
  folderName: string
  remoteMeta: DriveBackupMeta | null
  accountEmail: string | null
  accountName: string | null
}

interface DriveAboutApiResponse {
  user?: {
    emailAddress?: string
    displayName?: string
  }
}

interface GisTokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void
}

interface GisOAuth2Namespace {
  initTokenClient: (config: {
    client_id: string
    scope: string
    hint?: string
    callback: (response: GisTokenResponse) => void
    error_callback?: (err: { type?: string; message?: string }) => void
  }) => GisTokenClient
  revoke?: (token: string, done?: () => void) => void
}

interface GoogleGlobal {
  accounts?: {
    oauth2?: GisOAuth2Namespace
  }
}

interface DriveFileApiEntry {
  id?: string
  name?: string
  modifiedTime?: string
  size?: string
}

interface DriveFileListApiResponse {
  files?: DriveFileApiEntry[]
  error?: { message?: string }
}

type SessionListener = (snapshot: DriveSessionSnapshot) => void

let accessToken: string | null = null
let tokenExpiresAt = 0
let gisLoadPromise: Promise<void> | null = null

const EMPTY_SESSION: DriveSessionSnapshot = {
  status: 'disconnected',
  connected: false,
  folderId: null,
  folderName: DEFAULT_DRIVE_FOLDER_NAME,
  remoteMeta: null,
  accountEmail: null,
  accountName: null,
  expiresAt: null,
  lastError: null,
}

function clearPersistedSession(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // Ignora falhas de armazenamento restrito.
  }
}

function savePersistedSession(snapshot: DriveSessionSnapshot): void {
  if (typeof window === 'undefined') return
  if (!snapshot.connected || !accessToken || tokenExpiresAt <= Date.now()) {
    clearPersistedSession()
    return
  }
  const payload: PersistedDriveSession = {
    accessToken,
    expiresAt: tokenExpiresAt,
    folderId: snapshot.folderId,
    folderName: snapshot.folderName,
    remoteMeta: snapshot.remoteMeta,
    accountEmail: snapshot.accountEmail,
    accountName: snapshot.accountName,
  }
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignora falhas de armazenamento restrito.
  }
}

function readPersistedSession(): DriveSessionSnapshot {
  if (typeof window === 'undefined') return { ...EMPTY_SESSION }
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return { ...EMPTY_SESSION }
    const parsed = JSON.parse(raw) as Partial<PersistedDriveSession>
    if (
      !parsed.accessToken ||
      typeof parsed.expiresAt !== 'number' ||
      Date.now() >= parsed.expiresAt - 30_000
    ) {
      clearPersistedSession()
      return { ...EMPTY_SESSION }
    }
    accessToken = parsed.accessToken
    tokenExpiresAt = parsed.expiresAt
    return {
      status: 'connected',
      connected: true,
      folderId: typeof parsed.folderId === 'string' ? parsed.folderId : null,
      folderName:
        typeof parsed.folderName === 'string' && parsed.folderName.trim()
          ? parsed.folderName
          : DEFAULT_DRIVE_FOLDER_NAME,
      remoteMeta: parsed.remoteMeta ?? null,
      accountEmail:
        typeof parsed.accountEmail === 'string' ? parsed.accountEmail : null,
      accountName:
        typeof parsed.accountName === 'string' ? parsed.accountName : null,
      expiresAt: parsed.expiresAt,
      lastError: null,
    }
  } catch {
    clearPersistedSession()
    return { ...EMPTY_SESSION }
  }
}

let session: DriveSessionSnapshot = readPersistedSession()

const listeners = new Set<SessionListener>()

function emit(patch: Partial<DriveSessionSnapshot>): DriveSessionSnapshot {
  session = { ...session, ...patch }
  if (session.connected) {
    savePersistedSession(session)
  }
  listeners.forEach((listener) => {
    try {
      listener(session)
    } catch {
      // Ignora erro em listener externo.
    }
  })
  return session
}

function getGoogleNamespace(): GisOAuth2Namespace | null {
  if (typeof window === 'undefined') return null
  const g = (window as unknown as { google?: GoogleGlobal }).google
  return g?.accounts?.oauth2 ?? null
}

function isTokenValid(): boolean {
  return Boolean(accessToken) && Date.now() < tokenExpiresAt - 15_000
}

function clearToken(status: DriveConnectionStatus, lastError: string | null) {
  accessToken = null
  tokenExpiresAt = 0
  clearPersistedSession()
  emit({
    status,
    connected: false,
    folderId: null,
    remoteMeta: null,
    accountEmail: null,
    accountName: null,
    expiresAt: null,
    lastError,
  })
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

function mapFileMeta(entry: DriveFileApiEntry | undefined): DriveBackupMeta | null {
  if (!entry?.id || !entry?.name || !entry?.modifiedTime) return null
  const sizeBytes = Number(entry.size ?? 0)
  return {
    id: entry.id,
    name: entry.name,
    modifiedTime: entry.modifiedTime,
    sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : 0,
  }
}

export function getDefaultDriveClientId(): string {
  const envVal = import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID as string | undefined
  return envVal?.trim() ?? ''
}

export function getSyncTimestamp(): number {
  return Date.now()
}

export function getDriveSession(): DriveSessionSnapshot {
  return session
}

export function subscribeDriveSession(listener: SessionListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function hasNewerRemoteBackup(
  remoteMeta: DriveBackupMeta | null,
  lastSyncAt?: number | null,
  lastRemoteModifiedAt?: string | null,
): boolean {
  if (!remoteMeta?.modifiedTime) return false
  if (lastRemoteModifiedAt && remoteMeta.modifiedTime === lastRemoteModifiedAt) {
    return false
  }
  const remoteMs = Date.parse(remoteMeta.modifiedTime)
  if (!Number.isFinite(remoteMs)) return false
  return remoteMs > (lastSyncAt ?? 0) + 5000
}

async function loadGoogleIdentityScript(): Promise<void> {
  if (getGoogleNamespace()) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Sem conexão com a internet. Conecte-se para vincular o Google Drive.')
  }
  if (gisLoadPromise) return gisLoadPromise

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`,
    )
    if (existing) {
      if (getGoogleNamespace()) {
        resolve()
        return
      }
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null
          reject(new Error('Não foi possível carregar o login do Google.'))
        },
        { once: true },
      )
      return
    }

    const script = document.createElement('script')
    script.src = GIS_SCRIPT_URL
    script.async = true
    script.defer = true

    const timeout = window.setTimeout(() => {
      script.remove()
      gisLoadPromise = null
      reject(new Error('Tempo esgotado ao carregar o serviço do Google Drive.'))
    }, 12_000)

    script.onload = () => {
      window.clearTimeout(timeout)
      if (getGoogleNamespace()) {
        resolve()
      } else {
        gisLoadPromise = null
        reject(new Error('Serviço de autenticação do Google indisponível.'))
      }
    }

    script.onerror = () => {
      window.clearTimeout(timeout)
      script.remove()
      gisLoadPromise = null
      reject(new Error('Não foi possível conectar ao Google (verifique sua rede).'))
    }

    document.head.appendChild(script)
  })

  return gisLoadPromise
}

async function driveFetch(url: string, init?: RequestInit): Promise<Response> {
  if (!isTokenValid() || !accessToken) {
    clearToken(
      'disconnected',
      'Sessão do Google Drive expirou. Clique em Conectar novamente.',
    )
    throw new Error('Sessão do Google Drive expirou. Clique em Conectar novamente.')
  }

  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)

  const res = await fetch(url, { ...init, headers })
  if (res.status === 401) {
    clearToken(
      'disconnected',
      'Sessão do Google Drive expirou. Clique em Conectar novamente.',
    )
    throw new Error('Sessão do Google Drive expirou. Clique em Conectar novamente.')
  }
  return res
}

async function ensureDriveArcaFolder(folderName: string): Promise<string> {
  const safeName = folderName.trim() || DEFAULT_DRIVE_FOLDER_NAME
  const query = `mimeType='${FOLDER_MIME}' and name='${escapeDriveQuery(safeName)}' and trashed=false`
  const searchUrl = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=5&spaces=drive`
  const searchRes = await driveFetch(searchUrl)
  if (!searchRes.ok) {
    throw new Error(`Falha ao consultar pastas no Google Drive (${searchRes.status}).`)
  }
  const searchData = (await searchRes.json()) as DriveFileListApiResponse
  const existingId = searchData.files?.[0]?.id
  if (existingId) return existingId

  const createRes = await driveFetch(`${DRIVE_API_BASE}/files?fields=id,name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: safeName,
      mimeType: FOLDER_MIME,
    }),
  })
  if (!createRes.ok) {
    throw new Error(`Falha ao criar a pasta "${safeName}" no Google Drive.`)
  }
  const created = (await createRes.json()) as DriveFileApiEntry
  if (!created.id) {
    throw new Error('Google Drive não retornou o ID da pasta criada.')
  }
  return created.id
}

async function getDriveBackupMeta(folderId: string): Promise<DriveBackupMeta | null> {
  const query = `name='${escapeDriveQuery(DRIVE_SYNC_FILE_NAME)}' and '${escapeDriveQuery(folderId)}' in parents and trashed=false`
  const url = `${DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime%20desc&pageSize=3&spaces=drive`
  const res = await driveFetch(url)
  if (!res.ok) {
    throw new Error(`Falha ao verificar backup no Google Drive (${res.status}).`)
  }
  const data = (await res.json()) as DriveFileListApiResponse
  return mapFileMeta(data.files?.[0])
}

async function fetchDriveAccountInfo(): Promise<{
  email: string | null
  name: string | null
}> {
  try {
    const res = await driveFetch(
      `${DRIVE_API_BASE}/about?fields=user(emailAddress,displayName)`,
    )
    if (!res.ok) return { email: null, name: null }
    const data = (await res.json()) as DriveAboutApiResponse
    return {
      email: data.user?.emailAddress?.trim() || null,
      name: data.user?.displayName?.trim() || null,
    }
  } catch {
    return { email: null, name: null }
  }
}

export interface ConnectDriveOptions {
  hintEmail?: string | null
  forceAccountPicker?: boolean
}

export async function connectGoogleDrive(
  clientId: string,
  folderName: string = DEFAULT_DRIVE_FOLDER_NAME,
  options?: ConnectDriveOptions,
): Promise<DriveSessionSnapshot> {
  const trimmedClientId = clientId.trim()
  const safeFolder = folderName.trim() || DEFAULT_DRIVE_FOLDER_NAME
  if (!trimmedClientId) {
    const msg =
      'Informe seu Google OAuth Client ID antes de conectar ao Google Drive.'
    emit({ status: 'error', connected: false, lastError: msg, folderName: safeFolder })
    throw new Error(msg)
  }

  emit({ status: 'connecting', folderName: safeFolder, lastError: null })

  try {
    await loadGoogleIdentityScript()
    const oauth2 = getGoogleNamespace()
    if (!oauth2) {
      throw new Error('API OAuth2 do Google indisponível no navegador.')
    }

    const hintEmail = options?.forceAccountPicker
      ? undefined
      : options?.hintEmail?.trim() || undefined

    const tokenResp = await new Promise<GisTokenResponse>((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: trimmedClientId,
        scope: DRIVE_SCOPE,
        ...(hintEmail ? { hint: hintEmail } : {}),
        callback: (response) => {
          if (response.error || !response.access_token) {
            reject(
              new Error(
                response.error_description ||
                  response.error ||
                  'Autorização com o Google Drive cancelada.',
              ),
            )
            return
          }
          resolve(response)
        },
        error_callback: (err) => {
          reject(
            new Error(
              err.message ||
                'Janela de login do Google fechada ou bloqueada pelo navegador.',
            ),
          )
        },
      })
      client.requestAccessToken({
        prompt: options?.forceAccountPicker ? 'select_account' : '',
        ...(hintEmail ? { hint: hintEmail } : {}),
      })
    })

    accessToken = tokenResp.access_token ?? null
    const expiresSec = Math.max(60, Number(tokenResp.expires_in ?? 3600))
    tokenExpiresAt = Date.now() + expiresSec * 1000

    const [folderId, accountInfo] = await Promise.all([
      ensureDriveArcaFolder(safeFolder),
      fetchDriveAccountInfo(),
    ])
    const remoteMeta = await getDriveBackupMeta(folderId)

    return emit({
      status: 'connected',
      connected: true,
      folderId,
      folderName: safeFolder,
      remoteMeta,
      accountEmail: accountInfo.email,
      accountName: accountInfo.name,
      expiresAt: tokenExpiresAt,
      lastError: null,
    })
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Falha ao conectar ao Google Drive.'
    clearToken('error', message)
    throw new Error(message, { cause: err })
  }
}

export function disconnectGoogleDrive(): void {
  const token = accessToken
  const oauth2 = getGoogleNamespace()
  if (token && oauth2?.revoke) {
    try {
      oauth2.revoke(token)
    } catch {
      // Ignora erro na revogação remota.
    }
  }
  clearToken('disconnected', null)
}

export async function refreshDriveRemoteMeta(): Promise<DriveBackupMeta | null> {
  if (!isTokenValid()) {
    return null
  }
  emit({ status: 'syncing', lastError: null })
  try {
    const folderId =
      session.folderId ?? (await ensureDriveArcaFolder(session.folderName))
    const remoteMeta = await getDriveBackupMeta(folderId)
    emit({
      status: 'connected',
      connected: true,
      folderId,
      remoteMeta,
      lastError: null,
    })
    return remoteMeta
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Não foi possível verificar o Google Drive.'
    if (isTokenValid()) {
      emit({ status: 'error', connected: true, lastError: message })
    }
    throw new Error(message, { cause: err })
  }
}

export async function pushBackupToDrive(
  jsonText: string,
  folderName?: string,
): Promise<DriveBackupMeta> {
  if (!isTokenValid()) {
    clearToken(
      'disconnected',
      'Conecte sua conta Google antes de enviar o backup.',
    )
    throw new Error('Conecte sua conta Google antes de enviar o backup.')
  }

  const targetFolderName = folderName?.trim() || session.folderName || DEFAULT_DRIVE_FOLDER_NAME
  emit({ status: 'syncing', folderName: targetFolderName, lastError: null })

  try {
    const folderId =
      session.folderId && targetFolderName === session.folderName
        ? session.folderId
        : await ensureDriveArcaFolder(targetFolderName)
    const existing = await getDriveBackupMeta(folderId)

    const boundary = `thebooks_arca_${Date.now()}`
    const metadata: Record<string, unknown> = existing
      ? { name: DRIVE_SYNC_FILE_NAME, mimeType: 'application/json' }
      : {
          name: DRIVE_SYNC_FILE_NAME,
          mimeType: 'application/json',
          parents: [folderId],
        }

    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      jsonText,
      `--${boundary}--`,
      '',
    ].join('\r\n')

    const url = existing
      ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(existing.id)}?uploadType=multipart&fields=id,name,modifiedTime,size`
      : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,modifiedTime,size`

    const res = await driveFetch(url, {
      method: existing ? 'PATCH' : 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    })

    if (!res.ok) {
      throw new Error(`Falha ao enviar backup para o Google Drive (${res.status}).`)
    }

    const uploaded = mapFileMeta((await res.json()) as DriveFileApiEntry)
    if (!uploaded) {
      throw new Error('Resposta inválida do Google Drive após envio.')
    }

    emit({
      status: 'connected',
      connected: true,
      folderId,
      folderName: targetFolderName,
      remoteMeta: uploaded,
      lastError: null,
    })
    return uploaded
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao enviar backup para o Drive.'
    if (isTokenValid()) {
      emit({ status: 'error', connected: true, lastError: message })
    }
    throw new Error(message, { cause: err })
  }
}

export async function pullBackupFromDrive(
  fileId?: string,
): Promise<{ payload: StudioBackupPayload; meta: DriveBackupMeta }> {
  if (!isTokenValid()) {
    clearToken(
      'disconnected',
      'Conecte sua conta Google antes de baixar o backup.',
    )
    throw new Error('Conecte sua conta Google antes de baixar o backup.')
  }

  emit({ status: 'syncing', lastError: null })

  try {
    const folderId =
      session.folderId ?? (await ensureDriveArcaFolder(session.folderName))
    const latestMeta = await getDriveBackupMeta(folderId)
    const targetId = fileId ?? latestMeta?.id

    if (!targetId) {
      throw new Error('Nenhum arquivo de backup encontrado na pasta do Google Drive.')
    }

    const res = await driveFetch(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(targetId)}?alt=media`,
    )
    if (!res.ok) {
      throw new Error(`Falha ao baixar backup do Google Drive (${res.status}).`)
    }

    const text = await res.text()
    const parsed = JSON.parse(text) as StudioBackupPayload
    if (parsed.version !== 1 || !Array.isArray(parsed.books)) {
      throw new Error('O arquivo salvo no Google Drive não é um backup válido da Arca.')
    }

    const meta: DriveBackupMeta = latestMeta ?? {
      id: targetId,
      name: DRIVE_SYNC_FILE_NAME,
      modifiedTime: new Date().toISOString(),
      sizeBytes: text.length,
    }

    emit({
      status: 'connected',
      connected: true,
      folderId,
      remoteMeta: meta,
      lastError: null,
    })
    return { payload: parsed, meta }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao baixar backup do Drive.'
    if (isTokenValid()) {
      emit({ status: 'error', connected: true, lastError: message })
    }
    throw new Error(message, { cause: err })
  }
}
