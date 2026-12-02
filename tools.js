// Disable Right-Click Context Menu
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Disable Key Combinations (F12, Ctrl+U, Ctrl+S, Ctrl+Shift+I)
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'F12' ||
    (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) ||
    (e.ctrlKey && (e.key === 'u' || e.key === 'U' || e.key === 's' || e.key === 'S'))
  ) {
    e.preventDefault();
  }
});

function isValidDate(dateString) {
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

function formatCurrency(amount, locale = 'en-IN', currency = 'INR') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2
  }).format(amount);
}

function formatPercent(value) {
  if (!isFinite(value)) {
    return 'NIL';
  }
  return value.toFixed(2) + '%';
}

function loadCII() {
  let _cii = new Map();
  $.ajax({
    url: 'assets/script/cii.json',
    type: 'GET',
    dataType: 'json',
    async: false,
    success: function (data) {
      $.each(data, function (key, val) {
        _cii.set(key, val);
      });
    },
    statusCode: {
      404: function () {
        alert('There was a problem with the server. Try again soon!');
      }
    }
  });
  return _cii;
}

function getFY(_date) {
  let _Month = _date.getMonth() + 1;
  let _Year = _date.getFullYear();
  let _FY = '';

  if ((_Year <= 2001 && _Month < 4) || _Year < 2001) {
    _FY = '2001-2002';
  } else {
    if (_Month < 4) {
      _FY = (_Year - 1) + '-' + _Year;
    } else {
      _FY = _Year + '-' + (_Year + 1);
    }
  }
  return _FY;
}

function addImprovementRow() {
  $('.improvementsRow').append(`
    <div class="improvements">
      <div>
        <label class="sr-only">Improvement Amount</label>
        <input type="number" class="improvementCost" value="0" min="0" placeholder="Improvement Amount (₹)">
      </div>
      <div>
        <label class="sr-only">Improvement Date</label>
        <input type="date" id="imprDate" class="improvementDate">
      </div>
    </div>
  `);
}

/*function addMilestoneRow() {
  $('.paymentMilestoneRow').append(`
    <div class="milestone">
      <input type="text" value="" placeholder="Payment Stage">
      <input type="number" class="milestonePayment" value="0" min="0" placeholder="Payment Amount (₹)">
      <input type="date" class="milestoneDate">
    </div>
  `);
}*/

function setText(id, value) {
  $('#' + id).text(value);
}

function money(value) {
  return isFinite(value) ? formatCurrency(Number(value).toFixed(2)) : 'NIL';
}

function holdingPeriodLabel(purchaseDate, saleDate) {
  let start = new Date(purchaseDate.getTime());
  let end = new Date(saleDate.getTime());
  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(end.getFullYear(), end.getMonth(), 0).getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return years + ' Years ' + months + ' Months ' + days + ' Days';
}

function resetDashboard() {
  [
    'kpi-tax-saved', 'kpi-net-amount', 'kpi-effective-rate', 'dashboard-tax-saved', 'summary-old-tax', 'summary-new-tax', 'summary-tax-saved',
    'micro-ltcg-old', 'micro-ltcg-new', 'micro-holding-period', 'micro-effective-rate', 'break-sale-price', 'break-sale-price-new',
    'break-index-cost', 'break-cost', 'break-index-purchase-expenses', 'break-purchase-expenses', 'break-expenses', 'break-expenses-new',
    'break-index-improvement', 'break-improvement', 'break-cg-20-amount', 'break-cg-12-amount', 'break-savings', 'break-savings-new',
    'break-taxable-20-amount', 'break-taxable-12-amount', 'break-cg-20-tax', 'break-cg-12-tax', 'break-cg-20-surcharge', 'break-cg-12-surcharge',
    'break-cg-20-cess', 'break-cg-12-cess', 'break-cg-20-net-tax', 'break-cg-12-net-tax', 'net-sale-price', 'net-expenses',
    'net-tax', 'net-received', 'perf-purchase', 'perf-sale', 'perf-gain', 'perf-holding', 'perf-cagr', 'sec54-saving', 'sec54ec-saving',
    'combined-saving', 'oldTaxBarLabel', 'newTaxBarLabel'
  ].forEach(function (id) {
    setText(id, 'NIL');
  });

  setText('kpi-regime', 'Calculate');
  setText('kpi-regime-note', 'Enter transaction details');
  setText('recommended-title', 'Recommended: Calculate Tax');
  setText('recommended-copy', 'Enter your transaction details to compare old and new tax regimes.');
  setText('summary-saving-label', 'Tax Saved');
  setText('summary-saving-percent', 'Awaiting calculation');
  $('#oldTaxBar, #newTaxBar').css('height', '8px');
}

function updateDashboard(data) {

  const oldTax = data.oldTotalTax;
  const newTax = data.newTotalTax;
  const hasOld = oldTax !== null && isFinite(oldTax);
  const hasNew = newTax !== null && isFinite(newTax);
  const recommended = hasOld && oldTax < newTax ? 'Old Regime' : 'New Regime';
  const recommendedTax = recommended === 'Old Regime' && hasOld ? oldTax : newTax;
  const alternateTax = recommended === 'Old Regime' ? newTax : oldTax;
  const taxSaved = hasOld && hasNew ? Math.max(oldTax, newTax) - Math.min(oldTax, newTax) : 0;
  const netAmount = data.salePrice - data.expenses - recommendedTax;
  const effectiveRate = data.salePrice > 0 ? (recommendedTax / data.salePrice) * 100 : 0;
  const oldDisplay = hasOld ? money(oldTax) : 'Not available';
  const newDisplay = hasNew ? money(newTax) : 'NIL';
  const ltcgRecommended = recommended === 'Old Regime' && hasOld ? data.oldLtcg : data.newLtcg;
  const surchargeFactor = 1 + (data.annualIncome / 100);
  //console.log(surchargeFactor);
  const recommendedRate = recommended === 'Old Regime' ? 0.20 : 0.125;
  const taxMultiplier = recommendedRate * surchargeFactor * 1.04;
  const sec54Used = Math.max(Math.min(data.sec54, ltcgRecommended), 0);
  const sec54ecUsed = Math.max(Math.min(data.sec54ec, ltcgRecommended - sec54Used), 0);
  const sec54Saving = sec54Used * taxMultiplier;
  const sec54ecSaving = sec54ecUsed * taxMultiplier;
  const totalExemptionSaving = sec54Saving + sec54ecSaving;
  const totalInvestment = data.sec54 + data.sec54ec;
  const oldRegimeTaxable = data.oldLtcg - totalInvestment;
  const newRegimeTaxable = data.newLtcg - totalInvestment;
  const oldTaxable = data.oldLtcg - totalExemptionSaving;
  const newTaxable = data.newLtcg - totalExemptionSaving;
  const absoluteGain = data.salePrice - data.purchasePrice;
  const cagr = data.diffYears > 0 && data.purchasePrice > 0 && data.salePrice > 0 ?
    (Math.pow(data.salePrice / data.purchasePrice, 1 / data.diffYears) - 1) * 100 :
    0;

  setText('kpi-regime', recommended);
  setText('kpi-regime-note', taxSaved > 0 ? 'Saves ' + money(taxSaved) : 'Both regimes are comparable');
  setText('kpi-tax-saved', money(taxSaved));
  setText('kpi-net-amount', money(netAmount));
  setText('kpi-effective-rate', formatPercent(effectiveRate));
  setText('kpi-effective-note', 'On sale price');

  setText('recommended-title', 'Recommended: ' + recommended);
  setText('recommended-copy', taxSaved > 0 ?
    'You save ' + money(taxSaved) + ' in tax with the ' + recommended + '.' :
    'Both regimes currently produce the same tax outcome.');
  setText('dashboard-tax-saved', money(taxSaved));

  setText('summary-old-tax', oldDisplay);
  setText('summary-new-tax', newDisplay);
  setText('summary-saving-label', recommended === 'Old Regime' ? 'You Save with Old Regime' : 'You Save with New Regime');
  setText('summary-tax-saved', money(taxSaved));
  setText('summary-saving-percent', alternateTax && alternateTax > 0 ? formatPercent((taxSaved / alternateTax) * 100) + ' less tax' : 'Best available option');

  setText('micro-ltcg-old', hasOld ? money(data.oldLtcg) : 'Not available');
  setText('micro-ltcg-new', money(data.newLtcg));
  setText('micro-holding-period', data.holdingLabel);
  setText('micro-effective-rate', formatPercent(effectiveRate));

  setText('break-sale-price', money(data.salePrice));
  setText('break-sale-price-new', money(data.salePrice));
  setText('break-index-cost', money(data.indexedPurchasePrice));
  setText('break-cost', money(data.purchasePrice));
  setText('break-index-purchase-expenses', money(data.indexedPurchaseExpenses));
  setText('break-purchase-expenses', money(data.purchaseExpenses));
  setText('break-expenses', money(data.expenses));
  setText('break-expenses-new', money(data.expenses));
  setText('break-index-improvement', money(data.totalIndexedImprovementCost));
  setText('break-improvement', money(data.totalImprovementCost));
  setText('break-cg-20-amount', money(data.oldLtcg));
  setText('break-cg-12-amount', money(data.newLtcg));
  setText('break-savings', money(totalInvestment));
  setText('break-savings-new', money(totalInvestment));
  setText('break-taxable-20-amount', money(oldRegimeTaxable));
  setText('break-taxable-12-amount', money(newRegimeTaxable));
  setText('break-cg-20-tax', money(data.tax20));
  setText('break-cg-12-tax', money(data.tax12));
  setText('break-cg-20-surcharge', money(data.surcharge20));
  setText('break-cg-12-surcharge', money(data.surcharge12));
  console.log("surcharge - "+data.annualIncome);
  setText('break-surcharge-rate-20', '@ ' + data.annualIncome + '%');
  setText('break-surcharge-rate-12', '@ ' + data.annualIncome + '%');
  setText('break-cg-20-cess', money(data.cess20));
  setText('break-cg-12-cess', money(data.cess12));
  setText('break-cg-20-net-tax', money(oldTax));
  setText('break-cg-12-net-tax', money(newTax));


  //setText('break-cg-20-tax', money(data.oldTax));
  //setText('break-cg-12-tax', money(data.newTax));
  //setText('break-purchase-price', money(data.purchasePrice));
  //setText('break-purchase-expenses', recommended === 'Old Regime' ? money(data.indexedPurchaseExpenses) : money(data.purchaseExpenses));
  //setText('break-improvements', money(data.totalImprovementCost));
  // setText('break-ltcg', money(ltcgRecommended));
  // setText('break-tax', money(recommendedTax));
  // setText('break-total-tax', money(recommendedTax));

  setText('net-sale-price', money(data.salePrice));
  setText('net-expenses', money(data.expenses));
  setText('net-tax', money(recommendedTax));
  setText('net-received', money(netAmount));

  setText('perf-purchase', money(data.purchasePrice));
  setText('perf-sale', money(data.salePrice));
  setText('perf-gain', money(absoluteGain));
  setText('perf-holding', data.diffYears.toFixed(2) + ' Years');
  setText('perf-cagr', formatPercent(cagr) + ' p.a.');

  setText('sec54-saving', money(sec54Saving));
  setText('sec54ec-saving', money(sec54ecSaving));
  setText('combined-saving', money(totalExemptionSaving));

  const maxTax = Math.max(hasOld ? oldTax : 0, hasNew ? newTax : 0, 1);
  $('#oldTaxBar').css('height', Math.max(((hasOld ? oldTax : 0) / maxTax) * 170, 8) + 'px');
  $('#newTaxBar').css('height', Math.max(((hasNew ? newTax : 0) / maxTax) * 170, 8) + 'px');
  setText('oldTaxBarLabel', hasOld ? money(oldTax) : 'N/A');
  setText('newTaxBarLabel', hasNew ? money(newTax) : 'NIL');
}

function updateEMIDashboard(data) {
  //console.log(data);
  setText('kpi-emi-count', data.totalEMINumber);
  setText('kpi-emi', money(data.emiAmount));
  setText('kpi-total-int', money(data.totalInterest));
  setText('kpi-amount', money(data.totalAmount));
}


function updateFVDashboard(data) {
  //console.log(data);
  setText('kpi-opportunity-cost', money(data.opportunityCost));
  setText('kpi-amount-paid', money(data.amountPaid));
  setText('kpi-future-value', money(data.futureValue));
  setText('kpi-real-value', money(data.realValue));
}

$(document).ready(function () {
  $('input').on('focus', function () {
    $(this).select();
  });

  let now = new Date();
  let day = ('0' + now.getDate()).slice(-2);
  let month = ('0' + (now.getMonth() + 1)).slice(-2);
  let today = now.getFullYear() + '-' + month + '-' + day;

  $('#purchaseDate').val(today);
  $('#purchaseDate').attr('max', today);
  $('#saleDate').val(today);
  $('#saleDate').attr('max', today);

  addImprovementRow();
  $('.improvementDate').attr('max', today);
  resetDashboard();

  $('#addImprovement').click(function () {
    addImprovementRow();
    $('.improvementDate').attr('max', today);
  });

  $('.calculateLTGC').click(function () {
    //alert("in");
    let purchasePrice = parseFloat($('#purchasePrice').val()) || 0;
    let salePrice = parseFloat($('#salePrice').val()) || 0;
    let purchaseDate = new Date($('#purchaseDate').val()) || new Date();
    let saleDate = new Date($('#saleDate').val()) || new Date();
    let stamp = parseFloat($('#stampValue').val()) || 0;
    let purchaseExpenses = parseFloat($('#purchaseExpenses').val()) || 0;
    let expenses = parseFloat($('#saleExpenses').val()) || 0;
    let sec54 = parseFloat($('#sec54').val()) || 0;
    let sec54ec = parseFloat($('#sec54ec').val()) || 0;
    let annualIncome = parseFloat($('#annualIncome').val()) || 0;

    let cutOfDate = new Date('2024/07/23');
    let purchaseFY = '2026-2027';
    let saleFY = '2026-2027';
    let CII = new Map();
    let finalSale = 0;
    let indexedPurchase = 0;
    let totalImprovementCost = 0;
    let indexedTotalImprovementCost = 0;
    let oldTaxable = 0;
    let oldLtcg = null;
    let oldTotalTax = null;
    let newLtcg = 0;
    let newTotalTax = 0;
    let tax20 = 0;
    let tax12 = 0;
    let surcharge20 = 0;
    let surcharge12 = 0;
    let cess20 = 0;
    let cess12 = 0;


    $('#index-cost').html('NIL');
    $('#index-purchase-expenses').html('NIL');
    $('#index-improvement').html('NIL');
    $('#cg-20-amount').html('NIL');
    $('#taxable-20-amount').html('NIL');
    $('#tax-20').html('NIL');
    $('#surcharge-20').html('NIL');
    $('#cess-20').html('NIL');
    $('#total-tax-20').html('NIL');
    $('#cg-12-amount').html('NIL');
    $('#ltcg-12-amount').html('NIL');
    $('#taxable-12-amount').html('NIL');
    $('#tax-12').html('NIL');
    $('#surcharge-12').html('NIL');
    $('#cess-12').html('NIL');
    $('#total-tax-12').html('NIL');
    $('.surchargeRate').html('');
    resetDashboard();

    $('.surchargeRate').html((annualIncome === 0 ? '' : '(@ ' + annualIncome + '%)'));

    //sec54 = (sec54 <= 100000000 ? sec54 : 0);
    //sec54ec = (sec54ec <= 5000000 ? sec54ec : 0);

    if (purchasePrice === 0 || purchasePrice < 0) {
      alert('Please enter purchase price.');
      $('#purchasePrice').focus();
      return;
    }
    if (salePrice === 0 || salePrice < 0) {
      alert('Please enter sale price.');
      $('#salePrice').focus();
      return;
    }
    if (!isValidDate(purchaseDate)) {
      alert('Please select valid purchase date.');
      $('#purchaseDate').focus();
      return;
    }
    if (!isValidDate(saleDate)) {
      alert('Please select valid sale date.');
      $('#saleDate').focus();
      return;
    }
    if (saleDate <= purchaseDate) {
      alert('Sale date and purchase date cannot be same. Please select valid sale date.');
      $('#saleDate').focus();
      return;
    }

    if (sec54 > 100000000) {
      alert("Max new property investment under Sec 54 is 10.0 Cr.");
    }
    if (sec54ec > 5000000) {
      alert("Max investment in bonds under Sec 54ec is 50.0 Lacs.");
    }
    sec54 = Math.min(sec54, 100000000);
    sec54ec = Math.min(sec54ec, 5000000);

    if (salePrice < stamp) {
      let variation = (stamp - salePrice) / 100;
      if (variation > 0 && variation < 10) {
        finalSale = salePrice;
      } else {
        finalSale = Math.max(salePrice, stamp);
      }
    } else {
      finalSale = salePrice;
    }

    let diffTime = Math.abs(saleDate - purchaseDate);
    let diffYears = diffTime / (1000 * 60 * 60 * 24 * 365.25);
    let holdingPeriod = Math.floor(diffYears);

    if (holdingPeriod >= 2) {
      if (purchaseDate < cutOfDate) {
        CII = loadCII();

        purchaseFY = getFY(purchaseDate);
        let purchaseCII = CII.get(purchaseFY);
        saleFY = getFY(saleDate);
        let saleCII = CII.get(saleFY);

        indexedPurchase = parseFloat((purchasePrice * saleCII) / (purchaseCII));
        indexedPurchaseExpenses = parseFloat((purchaseExpenses * saleCII) / (purchaseCII));
        $('#index-cost').html(formatCurrency(indexedPurchase.toFixed(2)));
        $('#index-purchase-expenses').html(formatCurrency(indexedPurchaseExpenses.toFixed(2)));

        $('.improvements').each(function () {
          let improvementCost = parseFloat($(this).find('.improvementCost').val()) || 0;
          totalImprovementCost += improvementCost;
          let improvementDate = new Date($(this).find('.improvementDate').val()) || today;

          if (parseFloat(improvementCost) > 0) {
            if (isValidDate(improvementDate)) {
              if (improvementDate > purchaseDate && improvementDate < saleDate) {
                let improvementFY = getFY(new Date($(this).find('.improvementDate').val()));
                let improvementCII = CII.get(improvementFY);
                indexedTotalImprovementCost += parseFloat((improvementCost * saleCII) / (improvementCII));
              } else {
                indexedTotalImprovementCost += improvementCost;
                $(this).find('.improvementDate').focus();
                alert('Please select valid improvement date.');
              }
            } else {
              indexedTotalImprovementCost += improvementCost;
              $(this).find('.improvementDate').focus();
              alert('Please select valid improvement date.');
            }
          }
        });

        $('#index-improvement').html(formatCurrency(indexedTotalImprovementCost.toFixed(2)));

        let ltcg = parseFloat(finalSale) - (parseFloat(indexedPurchase) + parseFloat(indexedTotalImprovementCost) + parseFloat(indexedPurchaseExpenses) + parseFloat(expenses));
        oldLtcg = ltcg;

        if (ltcg > 0) {
          $('#cg-20-amount').html(formatCurrency(ltcg.toFixed(2)));
        } else {
          $('#cg-20-amount').html(formatCurrency(ltcg.toFixed(2)) + '<br>(Loss)');
        }

        let exemption = Math.min(ltcg, sec54 + sec54ec);
        let taxable = ltcg - exemption;
        let oldTaxable = taxable;
        $('#sec54-property').html(formatCurrency(sec54.toFixed(2)));
        $('#sec54ec-bond').html(formatCurrency(sec54ec.toFixed(2)));
        $('#combined-investment').html(formatCurrency((sec54 + sec54ec).toFixed(2)));
        $('#taxable-20-amount').html(formatCurrency(taxable.toFixed(2)));

        let ltcgTax = taxable * 0.20;
        tax20 = ltcgTax;
        if (ltcgTax > 0) {
          $('#tax-20').html(formatCurrency(ltcgTax.toFixed(2)));
        }

        let surcharge = 0;
        if (annualIncome > 0) {
          surcharge = ltcgTax * (annualIncome / 100);
          if (surcharge > 0) {
            $('#surcharge-20').html(formatCurrency(surcharge.toFixed(2)));
          }
        }
        surcharge20 = surcharge;

        let cess = (ltcgTax + surcharge) * 0.04;
        if (cess > 0) {
          $('#cess-20').html(formatCurrency(cess.toFixed(2)));
        }
        cess20 = cess;

        let totalTax = ltcgTax + surcharge + cess;
        oldTotalTax = totalTax;
        if (totalTax > 0) {
          $('#total-tax-20').html(formatCurrency(totalTax.toFixed(2)));
        }
      }

      let cg = parseFloat(finalSale) - (parseFloat(purchasePrice) + parseFloat(totalImprovementCost) + parseFloat(purchaseExpenses) + parseFloat(expenses));
      newLtcg = cg;

      if (cg > 0) {
        $('#ltcg-12-amount').html(formatCurrency(cg.toFixed(2)));
      } else {
        $('#ltcg-12-amount').html(formatCurrency(cg.toFixed(2)) + '<br>(Loss)');
      }

      let exemption = Math.min(cg, sec54 + sec54ec);
      let taxable = cg - exemption;
      $('#taxable-12-amount').html(formatCurrency(taxable.toFixed(2)));

      let ltcgTax = (taxable * 12.5) / 100;
      tax12 = ltcgTax;
      if (ltcgTax > 0) {
        $('#tax-12').html(formatCurrency(ltcgTax.toFixed(2)));
      }

      let surcharge = 0;
      if (annualIncome > 0) {
        surcharge = ltcgTax * (annualIncome / 100);
        if (surcharge > 0) {
          $('#surcharge-12').html(formatCurrency(surcharge.toFixed(2)));
        }
      }
      surcharge12 = surcharge;

      let cess = (ltcgTax + surcharge) * 0.04;
      if (cess > 0) {
        $('#cess-12').html(formatCurrency(cess.toFixed(2)));
      }
      cess12 = cess;
      let totalTax = ltcgTax + surcharge + cess;
      newTotalTax = totalTax;
      if (totalTax > 0) {
        $('#total-tax-12').html(formatCurrency(totalTax.toFixed(2)));
      }

      updateDashboard({
        purchasePrice: purchasePrice,
        indexedPurchasePrice: indexedPurchase,
        salePrice: salePrice,
        finalSale: finalSale,
        expenses: expenses,
        indexedPurchaseExpenses: indexedPurchaseExpenses,
        purchaseExpenses: purchaseExpenses,
        totalIndexedImprovementCost: indexedTotalImprovementCost,
        totalImprovementCost: totalImprovementCost,
        oldLtcg: oldLtcg,
        newLtcg: newLtcg,
        tax20: tax20,
        tax12: tax12,
        surcharge20: surcharge20,
        surcharge12: surcharge12,
        cess20: cess20,
        cess12: cess12,
        oldTotalTax: oldTotalTax,
        newTotalTax: newTotalTax,
        sec54: sec54,
        sec54ec: sec54ec,
        annualIncome: annualIncome,
        diffYears: diffYears,
        holdingLabel: holdingPeriodLabel(purchaseDate, saleDate)
      });
      $("#downloadLtcgPdf").prop("disabled", false);
    } else {
      alert('Holding period is less then 2 years, therefore Long Term Capital Gain is not applicable. Thus, the profit earned from the sale of property, will be added in your annual income and will be taxed as per Income Tax Rules.');
      return;
    }
  });
  
  /*$('#pdfLTCG').click(function () {
    generateLTCGPDF()();
  });*/

  $('#calculateEMI').click(function () {
    let P = parseFloat($('#loanAmount').val());
    let annualRate = parseFloat($('#interestRate').val());
    let years = parseFloat($('#loanTenure').val());

    if (!P || !annualRate || !years) {
      $('#resultEMI').html('Please enter all values.');
      return;
    }

    let r = annualRate / 12 / 100;
    let n = years * 12;
    let emi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    let totalPayment = emi * n;
    let totalInterest = totalPayment - P;

    $('#int').html(formatCurrency(totalInterest.toFixed(2)));
    $('#pr_int').html(formatCurrency(totalPayment.toFixed(2)));
    $('#emi_amt').html(formatCurrency(emi.toFixed(2)));

    console.log("updating dashboard");
    updateEMIDashboard({
      totalEMINumber: n,
      emiAmount: emi.toFixed(2),
      totalInterest: totalInterest.toFixed(2),
      totalAmount: totalPayment.toFixed(2)
    });
    console.log("dashboard updated");
  });

});


//OPERTUNITY COST START

const initialMilestones = [{
    id: 1,
    milestone: 'Booking Allocation (30%)',
    amount: 3000000,
    date: '2026-04-01'
  },
  {
    id: 2,
    milestone: 'Excavation Trigger (20%)',
    amount: 2000000,
    date: '2026-12-15'
  },
  {
    id: 3,
    milestone: 'Superstructure Slab (50%)',
    amount: 5000000,
    date: '2027-11-15'
  }
];

let chartInstance = null;
let customXirrTargets = [{
    label: 'Base Return',
    ratePercent: 10,
    isBase: true
  },
  {
    label: 'Target Target 1',
    ratePercent: 12,
    isBase: false
  }
  //{ label: 'Target Target 2', ratePercent: 15, isBase: false },
  //{ label: 'Target Target 3', ratePercent: 18, isBase: false },
  //{ label: 'Target Target 4', ratePercent: 20, isBase: false }
];

let isSyncingForm = false;

function formatIndianCurrency(num) {
  num = Math.round(num);
  let x = num.toString();
  let lastThree = x.substring(x.length - 3);
  let otherBits = x.substring(0, x.length - 3);
  if (otherBits != '') lastThree = ',' + lastThree;
  return '₹' + otherBits.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
}

function formatLakhStr(num) {
  return `(₹${(num / 100000).toFixed(2)} Lakh)`;
}

function parseDate(str) {
  return new Date(str);
}

function getUIDateString(dateObj) {
  const options = {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  };
  return dateObj.toLocaleDateString('en-GB', options);
}

function appendMilestoneRow(id, name = '', amount = '', date = '') {
  const aptCost = parseFloat($('#apt-cost').val()) || 0;
  let percentage = '';
  if (aptCost > 0 && amount !== '') {
    percentage = ((amount / aptCost) * 100).toFixed(2);
  }

  const milestoneHtml = `
      <div class="milestone-row" data-id="${id}">
          <input type="text" class="m-name form-control" value="${name}" placeholder="Milestone Name Structure">
          <div class="m-amount-wrapper">
              <span class="m-amount-symbol">₹</span>
              <input type="number" class="m-amount form-control" value="${amount}" placeholder="Amount Outlay">
          </div>
          <div class="m-pct-wrapper">
              <input type="number" class="m-pct form-control" value="${percentage}" placeholder="%" step="0.01">
              <span class="m-pct-symbol">%</span>
          </div>
          <input type="date" class="m-date form-control" value="${date}">
          <button class="delete-milestone">
              <i class="fa-solid fa-trash-can"></i>
          </button>
      </div>
  `;
  $('#milestone-container').append(milestoneHtml);
}

function synchronizeSpatialFields(triggerFieldId) {
  if (isSyncingForm) return;
  isSyncingForm = true;

  let size = parseFloat($('#apt-size').val());
  let rate = parseFloat($('#apt-psf-rate').val());
  let cost = parseFloat($('#apt-cost').val());

  if (triggerFieldId === 'apt-size' || triggerFieldId === 'apt-psf-rate') {
    if (!isNaN(size) && !isNaN(rate)) {
      $('#apt-cost').val(Math.round(size * rate));
    }
  } else if (triggerFieldId === 'apt-cost') {
    if (!isNaN(cost) && !isNaN(size) && size > 0) {
      $('#apt-psf-rate').val(Math.round(cost / size));
    } else if (!isNaN(cost) && !isNaN(rate) && rate > 0) {
      $('#apt-size').val(Math.round(cost / rate));
    }
  }
  isSyncingForm = false;
}

function calculateRequiredSalePriceForXIRR(targetRateDecimal, possessionDate) {
  let requiredSalePrice = 0;
  $('.milestone-row').each(function () {
    const amount = parseFloat($(this).find('.m-amount').val()) || 0;
    const dateStr = $(this).find('.m-date').val();
    if (dateStr && amount > 0) {
      const milestoneDate = new Date(dateStr);
      const dayDifference = (possessionDate - milestoneDate) / (1000 * 60 * 60 * 24);
      const t = Math.max(0, dayDifference / 365.25);
      requiredSalePrice += amount * Math.pow((1 + targetRateDecimal), t);
    }
  });
  return requiredSalePrice;
}

function calculateOpportunityCost() {
  const possessionStr = $('#possession-date').val();
  const globalRate = parseFloat($('#global-rate').val()) / 100;
  const inflationRate = 0.05;
  const aptSize = parseFloat($('#apt-size').val()) || 1; // Prevent division by zero errors

  if (!possessionStr) return;
  const possessionDate = parseDate(possessionStr);

  $('.meta-rate').text(($('#global-rate').val()) + '% p.a.');
  $('#meta-date').text(getUIDateString(possessionDate));
  $('#comp-custom-rate').text(($('#global-rate').val()) + '% p.a.');

  let totalPaid = 0;
  let totalFutureValue = 0;
  let totalFDValue = 0;
  let totalMFValue = 0;
  let graphDataPoints = [];

  $('.milestone-row').each(function () {
    const name = $(this).find('.m-name').val() || 'Milestone Entry';
    const amount = parseFloat($(this).find('.m-amount').val()) || 0;
    const dateStr = $(this).find('.m-date').val();

    if (dateStr && amount > 0) {
      const milestoneDate = parseDate(dateStr);
      totalPaid += amount;

      const totalDaysDiff = (possessionDate - milestoneDate) / (1000 * 60 * 60 * 24);
      const t = Math.max(0, totalDaysDiff / 365.25);

      const fvCustom = amount * Math.pow((1 + globalRate), t);
      const fvFD = amount * Math.pow((1 + 0.07), t);
      const fvMF = amount * Math.pow((1 + 0.09), t);

      totalFutureValue += fvCustom;
      totalFDValue += fvFD;
      totalMFValue += fvMF;

      graphDataPoints.push({
        name: name,
        date: milestoneDate,
        amount: amount,
        fv: fvCustom
      });
    }
  });

  graphDataPoints.sort((a, b) => a.date - b.date);

  let cumulativePaid = 0;
  let runningChartLabels = [];
  let chartPaidDataset = [];
  let chartFvDataset = [];

  graphDataPoints.forEach(pt => {
    cumulativePaid += pt.amount;
    runningChartLabels.push(pt.name);
    chartPaidDataset.push(cumulativePaid);
    chartFvDataset.push(pt.fv);
  });

  runningChartLabels.push('Possession Outlay Window');
  chartPaidDataset.push(totalPaid);
  chartFvDataset.push(totalFutureValue);

  const opportunityCost = totalFutureValue - totalPaid;
  const totalDaysHorizon = graphDataPoints.length > 0 ? (possessionDate - graphDataPoints[0].date) / (1000 * 60 * 60 * 24) : 0;
  const totalYearsHorizon = Math.max(0, totalDaysHorizon / 365.25);
  const realValue = totalFutureValue / Math.pow((1 + inflationRate), totalYearsHorizon);

  // Populate Absolute Cash values
  $('#res-total-paid').text(formatIndianCurrency(totalPaid));
  $('#res-total-paid-lakh').text(formatLakhStr(totalPaid));
  $('#res-opp-cost').text(formatIndianCurrency(opportunityCost));
  $('#res-opp-cost-lakh').text(formatLakhStr(opportunityCost));
  $('#res-future-value').text(formatIndianCurrency(totalFutureValue));
  $('#res-future-value-lakh').text(formatLakhStr(totalFutureValue));
  $('#res-real-value').text(formatIndianCurrency(realValue || totalPaid));
  $('#res-real-value-lakh').text(formatLakhStr(realValue || totalPaid));
  $('#inflationAssumed').text((inflationRate * 100) + " p.a.");

  // Populate dynamic Per Square Foot Rates
  $('#psf-total-paid').text(formatIndianCurrency(totalPaid / aptSize) + ' / Sq. Ft.');
  $('#psf-opp-cost').text(formatIndianCurrency(opportunityCost / aptSize) + ' / Sq. Ft.');
  $('#psf-future-value').text(formatIndianCurrency(totalFutureValue / aptSize) + ' / Sq. Ft.');
  $('#psf-real-value').text(formatIndianCurrency((realValue || totalPaid) / aptSize) + ' / Sq. Ft.');

  // Alternative Comparisons Layout Sync
  $('#comp-fd-val').text(formatIndianCurrency(totalFDValue));
  $('#comp-fd-lakh').text(formatLakhStr(totalFDValue));
  //$('#psf-comp-fd').text(formatIndianCurrency(totalFDValue / aptSize) + ' / Sq. Ft.');

  $('#comp-mf-val').text(formatIndianCurrency(totalMFValue));
  $('#comp-mf-lakh').text(formatLakhStr(totalMFValue));
  //$('#psf-comp-mf').text(formatIndianCurrency(totalMFValue / aptSize) + ' / Sq. Ft.');

  $('#comp-custom-val').text(formatIndianCurrency(totalFutureValue));
  $('#comp-custom-lakh').text(formatLakhStr(totalFutureValue));
  $('#psf-comp-custom').text(formatIndianCurrency(totalFutureValue / aptSize) + ' / Sq. Ft.');

  // Render Dynamic XIRR matrix contents with implicit / Sq. Ft outputs
  renderXirrMatrixRows(possessionDate, totalPaid, aptSize);

  // Line Graph Generation Engine trigger
  renderChart(runningChartLabels, chartPaidDataset, chartFvDataset);
}

function renderXirrMatrixRows(possessionDate, totalPaid, aptSize) {
  customXirrTargets[0].ratePercent = parseFloat($('#global-rate').val()) || 10;
  let tableHtml = '';

  customXirrTargets.forEach((target, index) => {
    const rateDecimal = target.ratePercent / 100;
    const requiredPrice = calculateRequiredSalePriceForXIRR(rateDecimal, possessionDate);
    const netProfit = requiredPrice - totalPaid;

    tableHtml += `
          <tr data-index="${index}">
              <td>
                  <div class="input-inline-wrapper">
                      <input type="number" class="table-input-rate xirr-rate-field" value="${target.ratePercent}" step="0.5" ${target.isBase ? 'disabled style="background-color:#e2e8f0; color:#64748b; cursor:not-allowed;"' : ''}>
                      <span style="font-weight: 600; color: #475569;">% XIRR ${target.isBase ? '(Base)' : ''}</span>
                  </div>
              </td>
              <td class="text-right text-bold-dark">
                  ${formatIndianCurrency(requiredPrice)}
                  <span class="cell-subtext">${formatIndianCurrency(requiredPrice / aptSize)} / Sq. Ft.</span>
              </td>
              <td class="text-right text-emerald">
                  ${formatIndianCurrency(netProfit)}
                  <span class="cell-subtext text-emerald">${formatIndianCurrency(netProfit / aptSize)} / Sq. Ft.</span>
              </td>
          </tr>
      `;
  });
  $('#xirr-table-rows').html(tableHtml);
}

function renderChart(labels, paidData, fvData) {
  const ctx = document.getElementById('growthChart').getContext('2d');
  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
          label: 'Cumulative Principle Paid Outlines',
          data: paidData,
          borderColor: '#94a3b8',
          borderWidth: 2,
          borderDash: [4, 4],
          backgroundColor: 'transparent',
          tension: 0.15,
          pointRadius: 4
        },
        {
          label: 'Compounding Opportunity Future Value',
          data: fvData,
          borderColor: '#143e2e',
          borderWidth: 3,
          backgroundColor: 'transparent',
          tension: 0.15,
          pointRadius: 5,
          pointBackgroundColor: '#143e2e'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            boxWidth: 12,
            font: {
              size: 11
            }
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return context.dataset.label + ': ' + formatIndianCurrency(context.parsed.y);
            }
          }
        }
      },
      scales: {
        y: {
          grid: {
            color: '#f1f5f9'
          },
          ticks: {
            font: {
              size: 10
            },
            callback: value => '₹' + (value / 10000000).toFixed(2) + ' Cr'
          }
        },
        x: {
          grid: {
            display: false
          },
          ticks: {
            font: {
              size: 10
            }
          }
        }
      }
    }
  });
}

$(document).ready(function () {
  // Load Initial Baseline Payment Schedules Setup Configuration
  initialMilestones.forEach(m => {
    appendMilestoneRow(m.id, m.milestone, m.amount, m.date);
  });

  calculateOpportunityCost();

  $('#add-milestone').on('click', function () {
    appendMilestoneRow($('.milestone-row').length + 1, 'Custom Construction Stage', '', '');
  });

  $(document).on('click', '.delete-milestone', function () {
    if ($('.milestone-row').length > 1) {
      $(this).closest('.milestone-row').remove();
      calculateOpportunityCost();
    } else {
      alert("Minimum one milestone component operational track required.");
    }
  });

  // 3-Way Auto Population Formula logic locks
  $('#apt-size, #apt-psf-rate, #apt-cost').on('input change', function () {
    synchronizeSpatialFields($(this).attr('id'));
    const updatedCost = parseFloat($('#apt-cost').val()) || 0;
    $('.milestone-row').each(function () {
      const amt = parseFloat($(this).find('.m-amount').val()) || 0;
      if (updatedCost > 0) {
        $(this).find('.m-pct').val(((amt / updatedCost) * 100).toFixed(2));
      }
    });
    calculateOpportunityCost();
  });

  $(document).on('input change', '.m-amount', function () {
    const row = $(this).closest('.milestone-row');
    const amt = parseFloat($(this).val()) || 0;
    const aptCost = parseFloat($('#apt-cost').val()) || 0;
    if (aptCost > 0) {
      row.find('.m-pct').val(((amt / aptCost) * 100).toFixed(2));
    }
    calculateOpportunityCost();
  });

  $(document).on('input change', '.m-pct', function () {
    const row = $(this).closest('.milestone-row');
    const pct = parseFloat($(this).val()) || 0;
    const aptCost = parseFloat($('#apt-cost').val()) || 0;
    if (aptCost > 0) {
      row.find('.m-amount').val(Math.round((pct / 100) * aptCost));
    }
    calculateOpportunityCost();
  });

  // Dual-Binding Matrix Logic Engine parameters
  // 1. If Amount changes -> update dynamic percentage tracking indicator
  $(document).on('input change', '.m-amount', function () {
    const row = $(this).closest('.milestone-row');
    const amt = parseFloat($(this).val()) || 0;
    const aptCost = parseFloat($('#apt-cost').val()) || 0;
    if (aptCost > 0) {
      row.find('.m-pct').val(((amt / aptCost) * 100).toFixed(2));
    }
    calculateOpportunityCost();
  });

  // 2. If Percentage changes -> update absolute dynamic cash amount framework
  $(document).on('input change', '.m-pct', function () {
    const row = $(this).closest('.milestone-row');
    const pct = parseFloat($(this).val()) || 0;
    const aptCost = parseFloat($('#apt-cost').val()) || 0;
    if (aptCost > 0) {
      row.find('.m-amount').val(Math.round((pct / 100) * aptCost));
    }
    calculateOpportunityCost();
  });

  // 3. If global Asset Value adjustments take place -> update entire percentages matrix list
  $('#apt-cost').on('input change', function () {
    const aptCost = parseFloat($(this).val()) || 0;
    $('.milestone-row').each(function () {
      const amt = parseFloat($(this).find('.m-amount').val()) || 0;
      if (aptCost > 0) {
        $(this).find('.m-pct').val(((amt / aptCost) * 100).toFixed(2));
      }
    });
    calculateOpportunityCost();
  });

  // 4. Interactive custom target matrix monitor binds
  $(document).on('input change', '.xirr-rate-field', function () {
    const rowIndex = $(this).closest('tr').data('index');
    const newRate = parseFloat($(this).val()) || 0;
    customXirrTargets[rowIndex].ratePercent = newRate;
    calculateOpportunityCost();
  });

  $('#calculate-btn').on('click', function () {
    calculateOpportunityCost();
  });
  $(document).on('change', '.m-date, #global-rate, #possession-date, #apt-size', function () {
    calculateOpportunityCost();
  });
});

// OPPERTUNITY COST ENDS


// NPV STARTS

$(document).ready(function () {
  // Multi-row generation tracker for dynamic timelines
  let yearCounter = 2;

  // Add cashflow entry row
  $('#add-cashflow-row').on('click', function () {
    yearCounter++;
    let rowHtml = `
            <div class="row cashflow-row align-items-center mb-3" data-year="${yearCounter}">
                <div class="col-4 col-sm-3">
                    <span class="year-label font-weight-bold">Year ${yearCounter}</span>
                </div>
                <div class="col-6 col-sm-7">
                    <input type="number" class="form-control-custom cashflow-input" placeholder="Expected Inflow (₹)" min="0">
                </div>
                <div class="col-2 col-sm-2 text-right">
                    <button type="button" class="btn-remove-row">×</button>
                </div>
            </div>`;
    $('#cashflow-rows-container').append(rowHtml);
  });

  // Remove targeted cashflow entry row and dynamically recalculate index labels
  $('#cashflow-rows-container').on('click', '.btn-remove-row', function () {
    $(this).closest('.cashflow-row').remove();
    yearCounter = 0;
    $('.cashflow-row').each(function () {
      yearCounter++;
      $(this).attr('data-year', yearCounter);
      $(this).find('.year-label').text('Year ' + yearCounter);
    });
  });

  // Main currency formatter function (Indian System style)
  function formatIndianCurrency(amount) {
    let x = Math.round(amount).toString();
    let lastThree = x.slice(-3);
    let otherNumbers = x.slice(0, -3);
    if (otherNumbers != '') lastThree = ',' + lastThree;
    let res = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
    return '₹' + res;
  }

  // NPV processing loop
  $('#btn-calculate-npv').on('click', function () {
    let initialInvestment = parseFloat($('#npv-initial-investment').val());
    let discountRate = parseFloat($('#npv-discount-rate').val()) / 100;

    // Validation Checks
    if (isNaN(initialInvestment) || isNaN(discountRate) || initialInvestment < 0 || discountRate < 0) {
      alert("Please fill in valid asset outflows and positive baseline hurdle metrics.");
      return;
    }

    let totalPVInflows = 0;
    let validInflowsGiven = false;

    // Parse individual chronological row steps 
    $('.cashflow-row').each(function () {
      let year = parseInt($(this).attr('data-year'));
      let inflowValue = parseFloat($(this).find('.cashflow-input').val());

      if (!isNaN(inflowValue) && inflowValue >= 0) {
        validInflowsGiven = true;
        // Standard Present Value compounding execution: PV = FV / (1 + r)^t
        let pvOfCurrentYear = inflowValue / Math.pow((1 + discountRate), year);
        totalPVInflows += pvOfCurrentYear;
      }
    });

    if (!validInflowsGiven) {
      alert("Please enter at least one prospective timeline cash flow value.");
      return;
    }

    // Net Present Value formulation: PV of Inflows - Initial Outflow
    let absoluteNpv = totalPVInflows - initialInvestment;
    let valueInLakhs = (absoluteNpv / 100000).toFixed(2);

    // Render metrics dashboards
    $('#result-npv-value').text(formatIndianCurrency(absoluteNpv));
    $('#result-npv-lakhs').text(`(${valueInLakhs} Lakh)`);
    $('#breakdown-outflow').text(formatIndianCurrency(initialInvestment));
    $('#breakdown-pv-inflows').text(formatIndianCurrency(totalPVInflows));
    $('#breakdown-surplus').text(formatIndianCurrency(Math.max(0, absoluteNpv)));

    // Update UI panels based on mathematical yield values
    let statusBox = $('#npv-status-box');
    statusBox.removeClass('status-box-neutral status-box-positive status-box-negative');

    if (absoluteNpv > 0) {
      statusBox.addClass('status-box-positive');
      $('#npv-status-text').text('VIABLE INVESTMENT (Positive NPV)');
      $('#npv-verdict-text').text('This opportunity clears your hurdle rate and adds surplus present worth to capital reserves. Proceeding is recommended.');
    } else if (absoluteNpv < 0) {
      statusBox.addClass('status-box-negative');
      $('#npv-status-text').text('UNVIABLE INVESTMENT (Negative NPV)');
      $('#npv-verdict-text').text('The projected returns fail to clear the targeted cost of capital. Project configuration destroys overall current asset value.');
    } else {
      statusBox.addClass('status-box-neutral');
      $('#npv-status-text').text('BREAK-EVEN CONFIGURATION (Zero NPV)');
      $('#npv-verdict-text').text('The venture returns exact structural par alignment matching your preferred capital timeline demands.');
    }
  });
});

// NPV ENDS


// XIRR STARTS

        const xirr_initialMilestones = [
            { id: 1, milestone: 'Booking Allocation (30%)', amount: 3000000, date: '2026-04-01' },
            { id: 2, milestone: 'Excavation Trigger (20%)', amount: 2000000, date: '2026-12-15' },
            { id: 3, milestone: 'Superstructure Slab (50%)', amount: 5000000, date: '2027-11-15' }
        ];

        let chartXIRRInstance = null;
        //let isSyncingForm = false;

        function formatIndianCurrency(num) {
            num = Math.round(num);
            let sign = num < 0 ? "-" : "";
            let absNum = Math.abs(num);
            let x = absNum.toString();
            let lastThree = x.substring(x.length - 3);
            let otherBits = x.substring(0, x.length - 3);
            if (otherBits != '') lastThree = ',' + lastThree;
            return sign + '₹' + otherBits.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree;
        }

        function parseDate(str) { return new Date(str); }

        function getUIDateString(dateObj) {
            const options = { day: '2-digit', month: 'short', year: 'numeric' };
            return dateObj.toLocaleDateString('en-GB', options);
        }

          function appendXIRRMilestoneRow(id, name = '', amount = '', date = '') {
            const aptCost = parseFloat($('#xirr-apt-cost').val()) || 0;
            let percentage = '';
            if (aptCost > 0 && amount !== '') {
                percentage = ((amount / aptCost) * 100).toFixed(2);
            }

            const milestoneHtml = `
                <div class="xirr-milestone-row" data-id="${id}">
                    <input type="text" class="m-name form-control" value="${name}" placeholder="Milestone Phase Text">
                    <div class="m-amount-wrapper">
                        <span class="m-amount-symbol">₹</span>
                        <input type="number" class="m-amount form-control" value="${amount}" placeholder="Amount Outlay">
                    </div>
                    <div class="m-pct-wrapper">
                        <input type="number" class="m-pct form-control" value="${percentage}" placeholder="%" step="0.01">
                        <span class="m-pct-symbol">%</span>
                    </div>
                    <input type="date" class="m-date form-control" value="${date}">
                    <button class="delete-xirr-milestone">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            `;
            $('#xirr-milestone-container').append(milestoneHtml);
        }

        function synchronizeXIRRSpatialFields(triggerFieldId) {
            if (isSyncingForm) return;
            isSyncingForm = true;

            let size = parseFloat($('#xirr-apt-size').val());
            let rate = parseFloat($('#xirr-apt-psf-rate').val());
            let cost = parseFloat($('#xirr-apt-cost').val());

            if (triggerFieldId === 'xirr-apt-size' || triggerFieldId === 'xirr-apt-psf-rate') {
                if (!isNaN(size) && !isNaN(rate)) {
                    $('#xirr-apt-cost').val(Math.round(size * rate));
                }
            } else if (triggerFieldId === 'xirr-apt-cost') {
                if (!isNaN(cost) && !isNaN(size) && size > 0) {
                    $('#xirr-apt-psf-rate').val(Math.round(cost / size));
                } else if (!isNaN(cost) && !isNaN(rate) && rate > 0) {
                    $('#xirr-apt-size').val(Math.round(cost / rate));
                }
            }
            isSyncingForm = false;
        }

        // Newton-Raphson approximation algorithm for XIRR computation
        function calculateXIRR(cashFlows, dates) {
            let r = 0.1; // Baseline guess
            const maxIterations = 100;
            const precision = 1e-6;

            for (let i = 0; i < maxIterations; i++) {
                let f_val = 0;
                let df_val = 0;

                for (let j = 0; j < cashFlows.length; j++) {
                    const daysDiff = (dates[j] - dates[0]) / (1000 * 60 * 60 * 24);
                    const t = daysDiff / 365.25;

                    f_val += cashFlows[j] / Math.pow(1 + r, t);
                    df_val -= t * cashFlows[j] / Math.pow(1 + r, t + 1);
                }

                if (Math.abs(df_val) < 1e-10) break;
                let next_r = r - (f_val / df_val);

                if (Math.abs(next_r - r) < precision) {
                    return next_r;
                }
                r = next_r;
            }
            return r; // Fallback
        }

        function processPerformanceMetrics() {
            const possessionStr = $('#xirr-possession-date').val();
            const exitPrice = parseFloat($('#xirr-exit-price').val()) || 0;
            const aptSize = parseFloat($('#xirr-apt-size').val()) || 1;
            
            if (!possessionStr || exitPrice <= 0) return;
            const possessionDate = parseDate(possessionStr);

            let cashFlowsArray = [];
            let datesArray = [];
            let totalPaid = 0;
            let rawMilestones = [];

            $('.xirr-milestone-row').each(function() {
                const name = $(this).find('.m-name').val() || 'Investment Phase';
                const amount = parseFloat($(this).find('.m-amount').val()) || 0;
                const dateStr = $(this).find('.m-date').val();

                if (dateStr && amount > 0) {
                    const mDate = parseDate(dateStr);
                    totalPaid += amount;
                    
                    cashFlowsArray.push(-amount);
                    datesArray.push(mDate);

                    rawMilestones.push({
                        name: name,
                        dateObj: mDate,
                        dateStr: getUIDateString(mDate),
                        principal: amount
                    });
                }
            });

            if (rawMilestones.length === 0) return;

            // Sort timeline outlays chronologically
            rawMilestones.sort((a, b) => a.dateObj - b.dateObj);
            const initialProjectDate = rawMilestones[0].dateObj;
            const totalYearsHorizon = Math.max(0.05, (possessionDate - initialProjectDate) / (1000 * 60 * 60 * 24) / 365.25);

            // Compute standard output arrays clones for global metrics
            let baseCF = [...cashFlowsArray, exitPrice];
            let baseDates = [...datesArray, possessionDate];

            const globalXIRR = calculateXIRR(baseCF, baseDates);
            const globalROI = ((exitPrice - totalPaid) / totalPaid) * 100;
            const globalCAGR = (Math.pow((exitPrice / totalPaid), (1 / totalYearsHorizon)) - 1) * 100;

            // Update main scorecards display UI
            $('#res-xirr').text((globalXIRR * 100).toFixed(2) + '%');
            $('#res-roi').text(globalROI.toFixed(2) + '%');
            $('#res-absolute-profit').text('Absolute Gain: ' + formatIndianCurrency(exitPrice - totalPaid));
            $('#res-cagr').text(globalCAGR.toFixed(2) + '%');

            // Sync structural parameters meta line
            $('#meta-total-paid').text(formatIndianCurrency(totalPaid) + ` (${formatIndianCurrency(totalPaid/aptSize)}/sqft)`);
            $('#meta-xirr-exit-price').text(formatIndianCurrency(exitPrice) + ` (${formatIndianCurrency(exitPrice/aptSize)}/sqft)`);
            $('#meta-horizon').text(totalYearsHorizon.toFixed(2) + ' Years');

            // Populate Row 1 of the scenario variant pricing matrix dynamically
            $('#m-base-price').html(formatIndianCurrency(exitPrice) + ' <span class="cell-subtext">(Base Case Input)</span>');
            $('#m-base-psf').text(formatIndianCurrency(exitPrice / aptSize));
            $('#m-base-profit').html(formatIndianCurrency(exitPrice - totalPaid) + ` <span class="cell-subtext">${formatIndianCurrency((exitPrice - totalPaid) / aptSize)} / Sq. Ft.</span>`);
            $('#m-base-xirr').text((globalXIRR * 100).toFixed(2) + '%');
            $('#m-base-roi').text(globalROI.toFixed(2) + '%');
            $('#m-base-cagr').text(globalCAGR.toFixed(2) + '%');

            // Parse and evaluate Custom editable rows (Row 2 & 3 Scenario blocks)
            $('.editable-matrix-row').each(function() {
                const targetVal = parseFloat($(this).find('.target-matrix-input').val()) || 0;
                
                let targetCF = [...cashFlowsArray, targetVal];
                let targetXIRR = calculateXIRR(targetCF, baseDates);
                let targetROI = totalPaid > 0 ? ((targetVal - totalPaid) / totalPaid) * 100 : 0;
                let targetCAGR = (targetVal > 0 && totalPaid > 0) ? (Math.pow((targetVal / totalPaid), (1 / totalYearsHorizon)) - 1) * 100 : 0;
                let netProfit = targetVal - totalPaid;

                $(this).find('.matrix-out-psf').text(formatIndianCurrency(targetVal / aptSize));
                $(this).find('.matrix-out-profit').html(formatIndianCurrency(netProfit) + ` <span class="cell-subtext">${formatIndianCurrency(netProfit / aptSize)} / Sq. Ft.</span>`);
                $(this).find('.matrix-out-xirr').text((targetXIRR * 100).toFixed(2) + '%');
                $(this).find('.matrix-out-roi').text(targetROI.toFixed(2) + '%');
                $(this).find('.matrix-out-cagr').text(targetCAGR.toFixed(2) + '%');
            });

            // Build Chronological Future Value Breakdown Ledger Rows
            let ledgerHtml = '';
            let chartLabels = [];
            let chartPaidDataset = [];
            let chartGrowthDataset = [];
            let cumulativePaidTrack = 0;
            let cumulativeCalculatedTrack = 0;

            rawMilestones.forEach(item => {
                const daysToExit = (possessionDate - item.dateObj) / (1000 * 60 * 60 * 24);
                const t = Math.max(0, daysToExit / 365.25);
                
                const computedValAtExit = item.principal * Math.pow(1 + globalXIRR, t);
                const segmentROI = ((computedValAtExit - item.principal) / item.principal) * 100;
                const segmentCAGR = t > 0 ? (Math.pow((computedValAtExit / item.principal), (1 / t)) - 1) * 100 : 0;

                cumulativePaidTrack += item.principal;
                cumulativeCalculatedTrack += computedValAtExit;

                chartLabels.push(item.name);
                chartPaidDataset.push(cumulativePaidTrack);
                chartGrowthDataset.push(cumulativeCalculatedTrack);

                ledgerHtml += `
                    <tr>
                        <td class="text-dark">${item.name}</td>
                        <td>${item.dateStr}</td>
                        <td class="text-right">
                            ${formatIndianCurrency(item.principal)}
                            <span class="cell-subtext">${formatIndianCurrency(item.principal / aptSize)} / Sq. Ft.</span>
                        </td>
                        <td class="text-right text-bold-dark">
                            ${formatIndianCurrency(computedValAtExit)}
                            <span class="cell-subtext">${formatIndianCurrency(computedValAtExit / aptSize)} / Sq. Ft.</span>
                        </td>
                        <td class="text-right text-emerald">${segmentROI.toFixed(2)}%</td>
                        <td class="text-right text-dark">${segmentCAGR.toFixed(2)}%</td>
                    </tr>
                `;
            });

            // Append final presentation metrics row into ledger container elements
            chartLabels.push('Sale / Exit Window');
            chartPaidDataset.push(totalPaid);
            chartGrowthDataset.push(exitPrice);

            ledgerHtml += `
                <tr style="background-color: #f1f5f9; font-weight: 700;">
                    <td colspan="2" class="text-dark">Total Project Summary Portfolio</td>
                    <td class="text-right text-dark">
                        ${formatIndianCurrency(totalPaid)}
                        <span class="cell-subtext">${formatIndianCurrency(totalPaid / aptSize)} / Sq. Ft.</span>
                    </td>
                    <td class="text-right text-emerald">
                        ${formatIndianCurrency(exitPrice)}
                        <span class="cell-subtext text-emerald">${formatIndianCurrency(exitPrice / aptSize)} / Sq. Ft.</span>
                    </td>
                    <td class="text-right text-emerald">${globalROI.toFixed(2)}%</td>
                    <td class="text-right text-dark">${globalCAGR.toFixed(2)}%</td>
                </tr>
            `;
            $('#ledger-table-rows').html(ledgerHtml);

            // Re-render Graph Timeline
            renderXIRRChart(chartLabels, chartPaidDataset, chartGrowthDataset);
        }

        function renderXIRRChart(labels, paidData, growthData) {
            const ctx = document.getElementById('growthXIRRChart').getContext('2d');
            if (chartXIRRInstance) { chartXIRRInstance.destroy(); }

            chartXIRRInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Cumulative Capital Principal Paid',
                            data: paidData,
                            borderColor: '#94a3b8',
                            borderWidth: 2,
                            borderDash: [4, 4],
                            backgroundColor: 'transparent',
                            tension: 0.15,
                            pointRadius: 4
                        },
                        {
                            label: 'Asset Growth Tracking Vector (XIRR Base)',
                            data: growthData,
                            borderColor: '#143e2e',
                            borderWidth: 3,
                            backgroundColor: 'transparent',
                            tension: 0.15,
                            pointRadius: 5,
                            pointBackgroundColor: '#143e2e'
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } },
                        tooltip: {
                            callbacks: {
                                label: function(context) { return context.dataset.label + ': ' + formatIndianCurrency(context.parsed.y); }
                            }
                        }
                    },
                    scales: {
                        y: {
                            grid: { color: '#f1f5f9' },
                            ticks: { font: { size: 10 }, callback: value => '₹' + (value / 10000000).toFixed(2) + ' Cr' }
                        },
                        x: { grid: { display: false }, ticks: { font: { size: 10 } } }
                    }
                }
            });
        }

        $(document).ready(function() {
            // Load Initial Baselines
            xirr_initialMilestones.forEach(m => {
                appendXIRRMilestoneRow(m.id, m.milestone, m.amount, m.date);
            });

            processPerformanceMetrics();

            $('#add-xirr-milestone').on('click', function() {
                appendXIRRMilestoneRow($('.xirr-milestone-row').length + 1, 'Custom Phase Stage', '', '');
            });

            $(document).on('click', '.delete-xirr-milestone', function() {
                if($('.xirr-milestone-row').length > 1) {
                    $(this).closest('.xirr-milestone-row').remove();
                    processPerformanceMetrics();
                } else {
                    alert("Minimum one milestone trajectory line is required.");
                }
            });

            // Spatial Field Auto Population bindings
            $('#xirr-apt-size, #xirr-apt-psf-rate, #xirr-apt-cost').on('input change', function() {
                synchronizeXIRRSpatialFields($(this).attr('id'));
                
                const updatedCost = parseFloat($('#xirr-apt-cost').val()) || 0;
                $('.xirr-milestone-row').each(function() {
                    const amt = parseFloat($(this).find('.m-amount').val()) || 0;
                    if(updatedCost > 0) {
                        $(this).find('.m-pct').val(((amt / updatedCost) * 100).toFixed(2));
                    }
                });
                processPerformanceMetrics();
            });

            // Milestone outlays percentage framework listeners
            $(document).on('input change', '.m-amount', function() {
                const row = $(this).closest('.xirr-milestone-row');
                const amt = parseFloat($(this).val()) || 0;
                const aptCost = parseFloat($('#xirr-apt-cost').val()) || 0;
                if(aptCost > 0) {
                    row.find('.m-pct').val(((amt / aptCost) * 100).toFixed(2));
                }
                processPerformanceMetrics();
            });

            $(document).on('input change', '.m-pct', function() {
                const row = $(this).closest('.xirr-milestone-row');
                const pct = parseFloat($(this).val()) || 0;
                const aptCost = parseFloat($('#xirr-apt-cost').val()) || 0;
                if(aptCost > 0) {
                    row.find('.m-amount').val(Math.round((pct / 100) * aptCost));
                }
                processPerformanceMetrics();
            });

            // Custom scenario target matrix change listeners
            $(document).on('input change', '.target-matrix-input', function() {
                processPerformanceMetrics();
            });

            $('#calculate-btn').on('click', function() { processPerformanceMetrics(); });
            $(document).on('change', '.m-date, #xirr-exit-price, #xirr-possession-date', function() {
                processPerformanceMetrics();
            });
        });

// XIRR ENDS

// LTCG PDF CODE START

$(document).ready(function () {

    // Base64 Watermark Image (Andlay Estates Logo)
    const watermarkBase64 = 'data:image/webp;base64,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'; // Insert full image base64 here

    $('#downloadLtcgPdf').on('click', function (e) {
        e.preventDefault();

        // 1. Gather User Inputs from Form Fields
        const purchaseDate = $('#purchaseDate').val();
        const purchasePrice = $('#purchasePrice').val();
        //const improvementdate = $('#improvement_cost').val();
        //const improvementCost = $('#improvement_cost').val();
        const saleDate = $('#saleDate').val();
        const salePrice = $('#salePrice').val();
        const purchaseExpenses = $('#purchaseExpenses').val();
        const saleExpenses = $('#saleExpenses').val();

        // 2. Gather Calculated Results (Sections A, B, C, D, E)
        const oldLTCG = $('#micro-ltcg-old').text();
        const newLTCG = $('#micro-ltcg-new').text();
        const holdingPeriod = $('#micro-holding-period').text();
        const oldLTCGTax = $('#summary-old-tax').text();
        const newLTCGTax = $('#summary-new-tax').text();
        const taxSaved = $('#summary-tax-saved').text();
        const percentageSaved = $('#summary-saving-percent').text();
        const recommended = $('#recommended-title').text();

        const indexCost = $('#break-index-cost').text();
        const indexExpenses = $('#break-index-purchase-expenses').text();
        const indexImprovement = $('#break-index-improvement').text();
        const cg20Amount = $("#break-cg-20-amount").text();
        const cg20Taxable = $("#break-taxable-20-amount").text();
        const cg20Tax= $("#break-cg-20-tax").text();
        const cgSurchargeRate = $("#break-surcharge-rate-20").text();
        const cg20Surcharge = $("#break-cg-20-surcharge").text();
        const cg20Cess = $("#break-cg-20-cess").text();
        const cg20NetTax = $("#break-cg-20-net-tax").text();
        const cg12Amount = $("#break-cg-12-amount").text();
        const cg12Taxable = $("#break-taxable-12-amount").text();
        const cg12Tax= $("#break-cg-12-tax").text();
        const cg12Surcharge = $("#break-cg-12-surcharge").text();
        const cg12Cess = $("#break-cg-12-cess").text();
        const cg12NetTax = $("#break-cg-12-net-tax").text();
        const savings = $("#break-savings").text();

        const netAmountReceived = $("#net-received").text();
        const gain = $("#perf-gain").text();
        const cagr = $("#perf-cagr").text();

        const secD_sec54     = $('#sec54-property').text();
        const secD_sec54ec   = $('#sec54ec-bond').text();
        const secD_savings   = $('#combined-saving').text();
        const secD_investment = $('#combined-investment').text();

        let improvements = '';
        let totalImprovementCost = 0;
        $('.improvements').each(function () {
          let improvementCost = parseFloat($(this).find('.improvementCost').val()) || 0;
          totalImprovementCost += improvementCost;
          let improvementDate = new Date($(this).find('.improvementDate').val()) || today;
          if (parseFloat(improvementCost) > 0) {
            if (isValidDate(improvementDate)) {
              //let improvementCost = parseFloat($(this).find('.improvementCost').val());
              //let improvementDate = new Date($(this).find('.improvementDate').val());
              improvements += '<tr><th>Improvement date</th><td align="right">' + improvementDate + '</td></tr>';
              improvements += '<tr><th>Improvement cost</th><td align="right">₹ ' + improvementCost + '</td></tr>';
            }
          }else{
            improvements += '<tr><th>Improvement date</th><td align="right"> - </td></tr>';
            improvements += '<tr><th>Improvement cost</th><td align="right"> - </td></tr>';
          }
        });
        const improvementDetails = improvements;

        // 3. Construct Container HTML
        const pdfTemplate = `
        <div id="pdfPrintArea" style="font-family: 'Helvetica Neue', Arial, sans-serif; padding: 20px; color: #2c3e50; font-size: 10.5pt;">
            
            <!-- Watermark -->
            <img src="${watermarkBase64}" style="position: fixed; top: 15%; left: 15%; width: 70%; opacity: 0.08; z-index: -1000;" />

            <!-- Header -->
            <div style="border-bottom: 2px solid #1a365d; padding-bottom: 10px; margin-bottom: 15px;">
                <table style="width: 100%;">
                    <tr>
                        <td>
                            <h2 style="margin: 0; color: #1a365d; font-size: 20pt; font-weight: bold;">ANDLAY ESTATES</h2>
                            <div style="color: #718096; font-size: 9pt;">Estd. 2000 | Contact: +91 99100 53944</div>
                        </td>
                        <td style="text-align: right;">
                            <h3 style="margin: 0; color: #2b6cb0; font-size: 14pt;">LTCG Calculation Report</h3>
                            <div style="color: #718096; font-size: 9pt;">Date: ${new Date().toLocaleDateString('en-IN')}</div>
                        </td>
                    </tr>
                </table>
            </div>

            <!-- SECTION 1: USER INPUTS -->
            <div style="background-color: #1a365d; color: #fff; padding: 6px 10px; font-weight: bold; margin-bottom: 8px;">
                1. Property Details
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px;" border="1" borderColor="#e2e8f0" cellPadding="6">
                <tr><th>Purchase Date</th><td align="right">${new Date(purchaseDate).toLocaleDateString('en-IN')}</td></tr>
                <tr><th>Purchase Price</th><td align="right">₹ ${purchasePrice}</td></tr>
                <tr><th>Purchase Expenses</th><td align="right">₹ ${purchaseExpenses}</td></tr>'
                <tr><th colspan="2" style="background-color: #f0fff4; font-weight: bold;">Improvement Details</th></tr>
                ${improvementDetails}
                <tr><th>Sale Date</th><td align="right">${new Date(saleDate).toLocaleDateString('en-IN')}</td></tr>
                <tr><th>Full Sale Consideration</th><td align="right">₹ ${salePrice}</td></tr>
                <tr><th>Sale Expenses</th><td align="right">₹ ${saleExpenses}</td></tr>
            </table>

            <!-- SECTION 2: CALCULATION & RESULTS -->
            <div style="background-color: #1a365d; color: #fff; padding: 6px 10px; font-weight: bold; margin-bottom: 8px;">
                2. Calculation & Results
            </div>

            <!-- Section A -->
            <div style="background-color: #ebf8ff; color: #2b6cb0; padding: 4px 8px; font-weight: bold; border-left: 4px solid #3182ce; margin-bottom: 6px;">
                Section A: Results dashboard
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;" border="1" borderColor="#e2e8f0" cellPadding="6">
                <tr><th>LTCG (Old Regime)</th><td align="center">${oldLTCG}</td></tr>
                <tr><th>Total Tax Payable<br><small>(Old Regime)</small></th><td align="center">${oldLTCGTax}</td></tr>
                <tr><th>LTCG (New Regime)</th><td align="center">${newLTCG}</td></tr>
                <tr><th>Total Tax Payable<br><small>(New Regime)</small></th><td align="center">${newLTCGTax}</td></tr>
                <tr><th>Holding Period</th><td align="center">${holdingPeriod}</td></tr>
                <tr><th colspan="2" style="background-color: #ebf8ff; color: #2b6cb0; padding: 4px 8px; font-weight: bold; border-left: 4px solid #3182ce; margin-bottom: 6px;">
                ${recommended}</th></tr>
                <tr style="background-color: #ebf8ff; color: #2b6cb0; padding: 4px 8px; font-weight: bold; border-left: 4px solid #3182ce; margin-bottom: 6px;"><th>Tax Saved</th><td align="center">${taxSaved}<br><small>${percentageSaved}</small></td></tr>
            </table>

            <!-- Section B -->
            <div style="background-color: #ebf8ff; color: #2b6cb0; padding: 4px 8px; font-weight: bold; border-left: 4px solid #3182ce; margin-bottom: 6px;">
                Section B: Detailed Calculations
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;" border="1" borderColor="#e2e8f0" cellPadding="6">
                <tr><th colspan="2" align="middle">Breakdown - OLD Regime</th><th colspan="2" align="middle">Breakdown - New Regime</th></tr>
                <tr><td>Sale Price</td><td align="right">₹ ${salePrice}</td><td>Sale Price</td><td align="right">₹ ${salePrice}</td></tr>
                <tr><td>(-) Indexed Purchase Price</td><td align="right">₹ ${indexCost}</td><td>(-) Purchase Price</td><td align="right">₹ ${purchasePrice}</td></tr>
                <tr><td>(-) Indexed Purchase Expenses</td><td align="right">₹ ${indexExpenses}</td><td>(-) Purchase Expenses</td><td align="right">₹ ${purchaseExpenses}</td></tr>
                <tr><td>(-) Indexed Improvement Cost</td><td align="right">₹ ${indexImprovement}</td><td>(-) Improvement Cost</td><td align="right">₹ ${totalImprovementCost}</td></tr>
                <tr><td>(-) Sale Expenses</td><td align="right">₹ ${saleExpenses}</td><td>(-) Sale Expenses</td><td align="right">₹ ${saleExpenses}</td></tr>
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>Long Term Capital Gain</td><td align="right">₹ ${cg20Amount}</td><td>Long Term Capital Gain</td><td align="right">₹ ${cg12Amount}</td></tr>
                <tr><td>(-) Savings</td><td align="right">₹ ${savings}</td><td>(-) Savings</td><td align="right">₹ ${savings}</td></tr>
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>Taxable LTCG Amount</td><td align="right">₹ ${cg20Taxable}</td><td>Taxable LTCG Amount</td><td align="right">₹ ${cg12Taxable}</td></tr>
                <tr><td>Tax</td><td align="right">₹ ${cg20Tax}</td><td>Tax</td><td align="right">₹ ${cg12Tax}</td></tr>
                <tr><td>Surcharge ${cgSurchargeRate}</td><td align="right">₹ ${cg20Surcharge}</td><td>Surcharge ${cgSurchargeRate}</td><td align="right">₹15,00,000.00</td></tr>
                <tr><td>Cess @ 4 %</td><td align="right">₹ ${cg20Cess}</td><td>Cess @ 4 %</td><td align="right">₹ ${cg12Cess}</td></tr>
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>Total Tax Payable</td><td align="right">₹ ${cg20NetTax}</td><td>Total Tax Payable</td><td align="right">₹ ${cg12NetTax}</td></tr>
            </table>

            <!-- Section C -->
            <div style="background-color: #ebf8ff; color: #2b6cb0; padding: 4px 8px; font-weight: bold; border-left: 4px solid #3182ce; margin-bottom: 6px;">
                Section C: Net Realisation & Investment Performance
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;" border="1" borderColor="#e2e8f0" cellPadding="6">
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>Net Amount Received</td><td align="right">${netAmountReceived}</td></tr>
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>Absolute Gain</td><td align="right">${gain}</td></tr>
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>CAGR</td><td align="right">${cagr}</td></tr>
            </table>

            <!-- Section D -->
            <div style="background-color: #ebf8ff; color: #2b6cb0; padding: 4px 8px; font-weight: bold; border-left: 4px solid #3182ce; margin-bottom: 6px;">
                Section D: Exemptions Claimed
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;" border="1" borderColor="#e2e8f0" cellPadding="6">
                <tr><td>Exemption u/s 54 (New Property Investment)</td><td align="right">${secD_sec54}</td></tr>
                <tr><td>Exemption u/s 54EC (Bonds)</td><td align="right">${secD_sec54ec}</td></tr>
                <tr><td>Combined Investment</td><td align="right">${secD_investment}</td></tr>
                <tr style="background-color: #f0fff4; font-weight: bold;"><td>Total Tax Savings on Investment</td><td align="right">${secD_savings}</td></tr>
            </table>

            <!-- Notes & Assumptions -->
            <div style="background-color: #fffaf0; border-left: 4px solid #dd6b20; border: 1px solid #feebc8; padding: 10px; font-size: 8.5pt; color: #744210; margin-top: 20px;">
                <h4 style="margin: 0 0 5px 0; color: #c05621;">Notes & Assumptions:</h4>
                <ol style="margin: 0; padding-left: 15px;">
                  <li><strong>Holding Period:</strong> More than 24 months is treated as a long term capital asset.</li>
                  <li><strong>Calculation:</strong> LTCG = Selling Price - (Indexed Purchase Cost + Expenses + Improvements).</li>
                  <li><strong>Indexation Benefit:</strong> Cost Inflation Index adjusts purchase price for inflation and can reduce taxable gain.</li>
                  <li><strong>Tax Rate:</strong> Old regime uses 20% with indexation. New regime uses 12.5% without indexation.</li>
                  <li><strong>Expenses Allowed:</strong> Brokerage, legal fees, and transfer charges can be deducted.</li>
                  <li><strong>Improvements Cost:</strong> For capital gains tax in India, only capital improvements are generally added to the cost of acquisition. Routine maintenance or personal expenses are not.
                    <ul>
                      <li>
                        <strong>Generally allowed as improvement costs</strong>
                        <ul>
                          <li>These are examples that can qualify if supported by evidence and applicable tax rules:</li>
                          <li>Structural additions (new floor, room, basement)</li>
                          <li>Major renovation that enhances the property's value</li>
                          <li>Extension of the built-up area</li>
                          <li>Replacement of the roof (where it is a capital improvement)</li>
                          <li>Permanent modular kitchen (if treated as part of the property)</li>
                          <li>Built-in wardrobes fixed to the property</li>
                          <li>Permanent flooring replacement (e.g. marble, granite)</li>
                          <li>Electrical rewiring as part of a major renovation</li>
                          <li>Plumbing replacement during a major renovation</li>
                          <li>Boundary wall, gate, or compound wall</li>
                          <li>Lift installation in an independent building</li>
                          <li>Government charges paid for property regularisation or conversion, where they form part of the property's capital cost</li>
                        </ul>
                      </li>
                      <li>
                        <strong>Generally not allowed as improvement costs</strong>
                        <ul>
                          <li>These are typically considered repairs, maintenance, or personal expenses:</li>
                          <li>Painting and whitewashing</li>
                          <li>Annual maintenance charges</li>
                          <li>Society maintenance charges</li>
                          <li>Routine plumbing repairs</li>
                          <li>Minor electrical repairs</li>
                          <li>Pest control</li>
                          <li>Cleaning expenses</li>
                          <li>Gardening and landscaping maintenance</li>
                          <li>Interior decoration that is not permanently attached</li>
                          <li>Curtains, blinds, loose furniture</li>
                          <li>Appliances such as ACs, refrigerators, washing machines</li>
                          <li>Television, home theatre systems</li>
                          <li>Generator or inverter (unless permanently integrated into the building in a way that qualifies as a capital improvement)</li>
                          <li>Property tax</li>
                          <li>Home insurance</li>
                          <li>Electricity and water bills</li>
                          <li>Loan interest (this is governed by separate tax provisions and is not generally treated as a cost of improvement for capital gains)</li>
                        </ul>
                      </li>
                    </ul>
                  </li>
                  <li><strong>Exemptions & Deductions:</strong>
                    <ul>
                      <li><strong>New Property - Eligible under Section 54:</strong> Reinvest capital gains into a residential property in India. Purchased 1 year before or 2 years after, or construct within 3 years from the date of sale of property. Maximum eligible investment: ₹10 Cr</li>
                      <li><strong>Bonds - Eligible under Section 54EC:</strong> REC, PFC, IRFC and HUDCO Capital Gain Bonds. Maximum eligible investment: ₹50 lakh, to be made within 6 months of the property sale. Lock-in period: 5 years. Interest is taxable.
                      </li>
                    </ul>
                  </li>
                </ol>
            </div>

        </div>`;

        // 4. Render & Save PDF
        const opt = {
            margin:       [10, 10, 10, 10],
            filename:     'Andlay_Estates_LTCG_Calculation.pdf',
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, logging: false, useCORS: true },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        html2pdf().set(opt).from(pdfTemplate).save();
    });
});

// LTCG PDF CODE END

