import { useEffect, useRef } from 'react'
import axios from 'axios'
import { Modal } from 'antd'
import { useNavigate } from 'react-router-dom'

export function useBarcodeScanner(backendUrl) {
  const navigate = useNavigate()

  // ✅ lock to prevent multiple scans
  const isScanningRef = useRef(false)

  useEffect(() => {
    let buffer = ''
    let timer

    const handleKeyDown = (e) => {
      // ignore special keys
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return

      if (e.key === 'Enter') {
        if (buffer.length > 0 && !isScanningRef.current) {
          isScanningRef.current = true

          const barcode = buffer.replace(/\s/g, '').toUpperCase()
          buffer = ''

          console.log('📦 Scanned:', barcode)

          axios
            .post(
              `${backendUrl}/barcode/post-scan-product`,
              { item_code: barcode },
              { headers: { 'Content-Type': 'application/json' } }
            )
            .then(() => {
              // ✅ success case → release lock
              isScanningRef.current = false
            })
            .catch((err) => {
              const res = err?.response

              if (res?.status === 409) {
                const { message, invoice_no, invoice_id } = res.data

                Modal.warning({
                  title: 'Already Billed',
                  content: message,
                  okText: 'OK',
                  centered: true, // ✅ center align
                  closable: true, // ✅ show close (X) button
                  maskClosable: true, // ✅ click outside to close

                  onOk: () => {
                    isScanningRef.current = false
                  },
                  // ✅ ONLY navigate when user clicks
                  // onOk: () => {
                  //   if (invoice_id) {
                  //     navigate(`/editinvoice/${invoice_id}`)
                  //   } else {
                  //     Modal.error({
                  //       title: 'Error',
                  //       content: 'Invoice not found'
                  //     })
                  //   }
                  // },
                  onCancel: () => {
                    isScanningRef.current = false
                  },

                  afterClose: () => {
                    isScanningRef.current = false
                  }
                })
              } else {
                console.error('❌ Scanner Post Error:', err)
                isScanningRef.current = false
              }
            })
        }
      } else {
        buffer += e.key

        clearTimeout(timer)
        timer = setTimeout(() => {
          buffer = ''
        }, 50)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [backendUrl, navigate])
}
