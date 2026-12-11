import os
import subprocess
import sys

# Absolute paths
NODE_PATH = r"C:\Program Files\nodejs\node.exe"
APP_PATH = r"D:\rightupnext\Offline-billing-fullstack\backend\server.js"

# Windows-specific: hide console window
startupinfo = None
if os.name == "nt":
    startupinfo = subprocess.STARTUPINFO()
    startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW  # Hide console window

# Run Node.js server silently
subprocess.Popen(
    [NODE_PATH, APP_PATH] + sys.argv[1:],  # Pass additional args if needed
    stdout=subprocess.DEVNULL,  # Hide stdout
    stderr=subprocess.DEVNULL,  # Hide stderr
    stdin=subprocess.DEVNULL,   # Detach from any input
    startupinfo=startupinfo,
    close_fds=True               # Close file descriptors
)
# pyinstaller --onefile --windowed --add-data "server.js;." test.py