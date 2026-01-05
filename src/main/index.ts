import { app, shell, BrowserWindow, protocol, net, session } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { initializeIpcHandlers } from './ipc/handlers'

// Register custom protocol for serving local video files
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'local-video',
    privileges: {
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true
    }
  }
])

// Store reference to the main window
let mainWindow: BrowserWindow | null = null

/**
 * Create the main application window
 */
function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 15, y: 10 },
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Show window when ready to prevent visual flash
  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // Handle window close
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Open external links in default browser
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer based on electron-vite cli
  // Load the remote URL for development or the local html file for production
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Open DevTools in development
  if (is.dev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  }
}

/**
 * Get the main window instance
 */
export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

/**
 * Send a message to the renderer process
 */
export function sendToRenderer(channel: string, ...args: unknown[]): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, ...args)
  }
}

// App initialization
app.whenReady().then(() => {
  // Set app user model id for Windows
  electronApp.setAppUserModelId('com.ai-video-editor')

  // Configure Content Security Policy to allow OpenRouter API
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; " +
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
            "style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: blob: local-video:; " +
            "media-src 'self' blob: local-video:; " +
            "connect-src 'self' blob: https://openrouter.ai https://*.openrouter.ai https://huggingface.co https://*.huggingface.co ws://localhost:* http://localhost:*; " +
            "font-src 'self' data:;"
        ]
      }
    })
  })

  // Register protocol handler for local video files
  protocol.handle('local-video', (request) => {
    // Remove protocol prefix to get file path
    let filePath = request.url.replace('local-video://', '')
    // Decode any encoded characters (spaces become %20, etc.)
    filePath = decodeURIComponent(filePath)
    // On Windows, remove leading slash before drive letter (e.g., /C:/path -> C:/path)
    if (process.platform === 'win32' && filePath.startsWith('/')) {
      filePath = filePath.slice(1)
    }
    console.log('[Protocol] local-video request:', request.url)
    console.log('[Protocol] Resolved path:', filePath)
    return net.fetch(pathToFileURL(filePath).toString())
  })

  // Watch for shortcut keys in development
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Initialize all IPC handlers before creating the window
  initializeIpcHandlers()

  // Create the main window
  createWindow()

  // macOS: Re-create window when dock icon is clicked
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

// Quit when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Handle app quit
app.on('before-quit', () => {
  // Cleanup tasks can be added here
})

// Security: Prevent new window creation from renderer
app.on('web-contents-created', (_, contents) => {
  contents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl)
    // Allow navigation only to specific domains or local files
    if (parsedUrl.protocol !== 'file:' && !parsedUrl.host.includes('localhost')) {
      event.preventDefault()
    }
  })
})
