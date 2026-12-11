export const generateReceiptHTML = (invoiceData, profileData) => {
  const date = new Date(invoiceData.created_at || Date.now())
  const customer = invoiceData.customer || {}
  const totals = invoiceData.computedtotals || {}

  const paidAmount = totals.finalAmount ?? 0
  const subtotal = totals.subtotal ?? 0

  const cgst = parseFloat(
    totals.cgst?.split('=')[1]?.trim() ?? 0
  ).toFixed(2)

  const sgst = parseFloat(
    totals.sgst?.split('=')[1]?.trim() ?? 0
  ).toFixed(2)

  const status = totals.status ?? 'UnPaid'

  const upiString = `upi://pay?pa=${profileData.email}&pn=${encodeURIComponent(
    profileData.company_name || 'Company'
  )}&am=${paidAmount}`

  // ===============================
  // ITEMS SECTION (Aligned 79mm)
  // ===============================
  const itemsHTML = (invoiceData.items || [])
    .map(
      (i) => `
      <div class="item-row">
        <div class="item-name">${i.description || ''}</div>
        <div class="item-qty">${i.qty || 0}</div>
        <div class="item-rate">₹${parseFloat(i.rate || 0).toFixed(2)}</div>
        <div class="item-amt">₹${parseFloat(i.amount || 0).toFixed(2)}</div>
      </div>
      ${
        i.dis > 0
          ? `<div style="font-size:9px; margin-left:5px;">
               Disc: ${i.dis}% | GST: ${i.gst || 0}%
             </div>`
          : ''
      }
    `
    )
    .join('')

  return `
  <html>
  <head>
    <meta charset="UTF-8" />
    <style>
      @page { size: 79mm auto; margin: 0; }

      body {
        font-family: Arial, sans-serif;
        font-size: 11px;
        margin: 0;
        padding: 6px;
        width: 73mm;
        box-sizing: border-box;
      }

      hr {
        border-top: 1px dashed #000;
        margin: 6px 0;
      }

      .center { text-align: center; }
      .bold { font-weight: bold; }

      .row {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        margin-bottom: 3px;
      }

      .left { flex: 1; text-align: left; }

      .right {
        width: 70px;
        text-align: right;
      }

      .item-row {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        margin-bottom: 2px;
      }

      .item-name {
        width: 40%;
        word-wrap: break-word;
      }

      .item-qty {
        width: 15%;
        text-align: center;
      }

      .item-rate {
        width: 20%;
        text-align: right;
      }

      .item-amt {
        width: 25%;
        text-align: right;
      }

      img {
        display: block;
        margin: 0 auto;
      }

      .status-box {
        border: 2px dashed #000;
        padding: 4px;
        display: inline-block;
        font-weight: bold;
        margin-top: 6px;
      }
    </style>
  </head>

  <body>

    <!-- HEADER -->
    <div class="center bold" style="font-size:16px;">
      ${profileData.company_name || ''}
    </div>

    <div class="center" style="font-size:10px; margin-bottom:5px ;">
      ${profileData.slogan || ''}<br/>
      ${profileData.address || ''}<br/>
      ${profileData.state || ''}, ${profileData.country || ''}<br/>
      Ph: ${profileData.phone || ''}<br/>
      GST: ${profileData.gstNumber || ''}
    </div>

    <hr/>

    <!-- INVOICE INFO -->
    <div>Invoice: ${invoiceData.invoice_no || ''}</div>
    <div>Date: ${date.toLocaleDateString()} ${date.toLocaleTimeString()}</div>
    <div>Customer: ${customer.name || ''}</div>
    <div>Phone: ${customer.phone || ''}</div>
    ${customer.gst_number ? `<div>GST: ${customer.gst_number}</div>` : ''}

    <hr/>

    <!-- ITEMS HEADER -->
    <div class="item-row bold" style="border-bottom:1px solid #000; padding-bottom:3px;">
      <div class="item-name">ITEM</div>
      <div class="item-qty">QTY</div>
      <div class="item-rate">RATE</div>
      <div class="item-amt">AMT</div>
    </div>

    ${itemsHTML}

    <hr/>

    <!-- TOTALS -->
    <div class="row">
      <span class="left">Subtotal:</span>
      <span class="right">₹${parseFloat(subtotal).toFixed(2)}</span>
    </div>

    <div class="row">
      <span class="left">Discount:</span>
      <span class="right">₹${parseFloat(totals.discount || 0).toFixed(2)}</span>
    </div>

    <div class="row">
      <span class="left">Delivery:</span>
      <span class="right">₹${parseFloat(
        totals.deliveryCharge || totals.totalDeliveryCharge || 0
      ).toFixed(2)}</span>
    </div>

    <div class="row">
      <span class="left">CGST:</span>
      <span class="right">₹${cgst}</span>
    </div>

    <div class="row">
      <span class="left">SGST:</span>
      <span class="right">₹${sgst}</span>
    </div>

    <div class="row bold" style="font-size:13px; margin-top:5px; border-top:1px solid #000; padding-top:4px;">
      <span class="left">NET PAYABLE:</span>
      <span class="right">₹${parseFloat(paidAmount).toFixed(2)}</span>
    </div>

    <div class="center status-box">
      STATUS: ${status.toUpperCase()}
    </div>

    <!-- BANK DETAILS 
    ${
      profileData.bank_details
        ? `
        <hr/>
        <div style="font-size:9px;">
          <div class="bold">BANK DETAILS</div>
          <div>Bank: ${profileData.bank_details.bankName || ''}</div>
          <div>A/C: ${profileData.bank_details.accountNumber || ''}</div>
          <div>IFSC: ${profileData.bank_details.ifscCode || ''}</div>
          <div>Branch: ${profileData.bank_details.branchName || ''}</div>
        </div>
      `
        : ''
    }-->

    <!-- QR CODE 
    <div class="center" style="margin-top:10px;">
      <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(
        upiString
      )}" />
      <div style="font-size:10px; font-weight:bold;">SCAN TO PAY</div>
    </div>-->

    <hr/>

    <!-- FOOTER -->
    <div class="center" style="font-size:9px;">
      THANK YOU FOR YOUR BUSINESS!<br/>
      Please visit again 🙏
    </div>

  </body>
  </html>
  `
}
