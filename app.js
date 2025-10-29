class MarketOIAnalysis {
    constructor() {
        this.data = {};
        this.dates = ['14040726', '14040727', '14040728', '14040729', '14040730','14040803','14040804','14040805','14040806'];
        this.chart = null;
        this.maxDisplayDays = 21; // حداکثر 21 روز نمایش
    }

    async init() {
    try {
        await this.loadAllData();
        this.calculateMarketOI();
        this.renderChart();
        this.updateStats();
        this.addTooltips();  // اضافه شد
    } catch (error) {
        console.error('خطا در اجرای برنامه:', error);
    }
}


    async loadAllData() {
        for (const date of this.dates) {
            try {
                const response = await fetch(`processed_data_${date}.json`);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const jsonData = await response.json();
                this.data[date] = jsonData;
                console.log(`✅ ${date}: ${jsonData.length} نماد بارگذاری شد`);
            } catch (error) {
                console.error(`❌ خطا در بارگذاری ${date}:`, error);
            }
        }
    }

    getDisplayDates() {
        // اگر بیشتر از 21 روز داده داریم، فقط 21 روز آخر رو نشون بده
        if (this.dates.length > this.maxDisplayDays) {
            return this.dates.slice(-this.maxDisplayDays);
        }
        return this.dates;
    }

    calculateMarketOI() {
        this.marketOI = {};
        
        for (const date of this.dates) {
            if (!this.data[date]) continue;
            
            let totalBuyOI = 0;
            let totalSellOI = 0;
            let totalWeight = 0;
            let validSymbols = 0;
            
            // فیلتر: حجم 7 روزه >= 60% حجم ماهانه
            const filteredData = this.data[date].filter(item => {
                return item.volume_7days >= (0.6 * item.monthly_volume);
            });
            
            filteredData.forEach(item => {
                const weight = item.volume_7days;
                
                // محاسبه OI خرید با وزن حجم
                let buyOI = 0;
                if (item.buy_ratio < 1) {
                    buyOI = (1 - item.buy_ratio) * weight;
                } else {
                    buyOI = -(item.buy_ratio - 1) * weight;
                }
                
                // محاسبه OI فروش با وزن حجم
                let sellOI = 0;
                if (item.sell_ratio > 1) {
                    sellOI = (item.sell_ratio - 1) * weight;
                } else {
                    sellOI = -(1 - item.sell_ratio) * weight;
                }
                
                totalBuyOI += buyOI;
                totalSellOI += sellOI;
                totalWeight += weight;
                validSymbols++;
            });
            
            // میانگین وزنی
            if (totalWeight > 0) {
                this.marketOI[date] = {
                    buyOI: totalBuyOI / totalWeight,
                    sellOI: totalSellOI / totalWeight,
                    netOI: (totalBuyOI - totalSellOI) / totalWeight,
                    symbolCount: validSymbols,
                    totalSymbols: this.data[date].length,
                    filteredSymbols: filteredData.length,
                    totalVolume: totalWeight
                };
            }
        }
    }
calculateMovingAverage(data, period) {
    const result = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            result.push(null);
        } else {
            let sum = 0;
            for (let j = 0; j < period; j++) {
                sum += data[i - j];
            }
            result.push(sum / period);
        }
    }
    return result;
}

      renderChart() {
    const canvas = document.getElementById('oiChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const displayDates = this.getDisplayDates();

    const labels = displayDates.map(d => this.formatDate(d));
    const buyData = displayDates.map(d => this.marketOI[d]?.buyOI || 0);
    const sellData = displayDates.map(d => this.marketOI[d]?.sellOI || 0);
    const netData = displayDates.map(d => this.marketOI[d]?.netOI || 0);

    // محاسبه moving average
    const maPeriod = Math.max(2, Math.floor(displayDates.length / 2));
    const trendData = this.calculateMovingAverage(netData, maPeriod);

    // رنگ نقاط بر اساس مقدار منفی یا مثبت
    const pointColors = netData.map(value => 
        value < 0 ? 'rgba(34, 197, 94, 1)' : 'rgba(239, 68, 68, 1)'
    );

    this.chart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'OI خرید',
                    data: buyData,
                    backgroundColor: 'rgba(34, 197, 94, 0.7)',
                    borderColor: 'rgba(34, 197, 94, 1)',
                    borderWidth: 2,
                    borderRadius: 8,
                    barThickness: displayDates.length > 10 ? 25 : 40,
                    order: 1 // نمایش در جلو
                },
                {
                    label: 'OI فروش',
                    data: sellData,
                    backgroundColor: 'rgba(239, 68, 68, 0.7)',
                    borderColor: 'rgba(239, 68, 68, 1)',
                    borderWidth: 2,
                    borderRadius: 8,
                    barThickness: displayDates.length > 10 ? 25 : 40,
                    order: 1  // نمایش در جلو
                },
                {
    label: 'خالص OI',
    data: netData,
    type: 'line',
    borderColor: 'rgba(251, 191, 36, 1)',
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderWidth: 3,
    pointRadius: 5,
    pointBackgroundColor: netData.map(v => v < 0 ? '#22c55e' : '#ef4444'),
    pointBorderColor: netData.map(v => v < 0 ? '#22c55e' : '#ef4444'),
    tension: 0.2,
    order: 2
},
                {
                    label: `خط روند (MA ${maPeriod})`,
                    data: trendData,
                    type: 'line',
                    borderColor: 'rgba(156, 163, 175, 0.8)',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    tension: 0.3,
                    fill: false,
                    order: 3 // نمایش در پشت‌ترین
                }
            ]
        },
       options: {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
        mode: 'index',
        intersect: false
    },
    plugins: {
        legend: {
            display: true,
            position: 'top',
            labels: {
                font: { 
                    family: 'Vazirmatn',
                    size: 14 
                },
                padding: 15,
                usePointStyle: true
            }
        },
        tooltip: {
            enabled: true,
            backgroundColor: 'rgba(0, 0, 0, 0.9)',
            titleFont: {
                family: 'Vazirmatn',
                size: 14
            },
            bodyFont: {
                family: 'Vazirmatn',
                size: 13
            },
            padding: 12,
            displayColors: true,
            rtl: true,
            textDirection: 'rtl',
            callbacks: {
                title: function(tooltipItems) {
                    return `تاریخ: ${tooltipItems[0].label}`;
                },
                label: function(context) {
                    let label = context.dataset.label || '';
                    if (label) {
                        label += ': ';
                    }
                    if (context.parsed.y !== null) {
                        label += context.parsed.y.toFixed(3);
                    }
                    return label;
                },
                afterBody: function(tooltipItems) {
                    const date = this.dates[tooltipItems[0].dataIndex];
                    const data = this.marketOI[date];
                    if (data) {
                        return [
                            '',
                            `📊 اطلاعات تکمیلی:`,
                            `نمادهای فیلتر شده: ${data.filteredSymbols}`,
                            `کل نمادها: ${data.totalSymbols}`,
                            `درصد فیلتر: ${((data.filteredSymbols/data.totalSymbols)*100).toFixed(1)}%`
                        ];
                    }
                    return [];
                }.bind(this)
            }
        }
    },
    scales: {
        x: {
            grid: { 
                color: 'rgba(107, 114, 128, 0.1)',
                display: true
            },
            ticks: {
                font: { 
                    family: 'Vazirmatn',
                    size: displayDates.length > 15 ? 10 : 12 
                },
                color: '#6B7280',
                maxRotation: 45,
                minRotation: displayDates.length > 10 ? 45 : 0
            }
        },
        y: {
            grid: { 
                color: 'rgba(107, 114, 128, 0.1)',
                display: true
            },
            ticks: {
                font: { 
                    family: 'Vazirmatn',
                    size: 12 
                },
                color: '#6B7280',
                callback: function(value) {
                    return value.toFixed(2);
                }
            },
            title: {
                display: true,
                text: 'Open Interest (میانگین وزنی)',
                font: { 
                    family: 'Vazirmatn',
                    size: 14 
                }
            }
        }
    }
}



addTooltips() {
    const displayDates = this.getDisplayDates();
    if (displayDates.length === 0) return;

    const lastDate = displayDates[displayDates.length - 1];
    const firstDate = displayDates[0];
    const previousDate = displayDates.length > 1 ? displayDates[displayDates.length - 2] : firstDate;
    
    const lastOI = this.marketOI[lastDate];
    const firstOI = this.marketOI[firstDate];
    const previousOI = this.marketOI[previousDate];

    if (!lastOI || !firstOI) return;

    const statCards = document.querySelectorAll('.stat-card');

    // Tooltip برای OI خرید
    if (statCards[0]) {
        const buyChangeDay = previousOI ? 
            ((lastOI.buyOI - previousOI.buyOI) / Math.abs(previousOI.buyOI || 1) * 100) : 0;
        const buyChangePeriod = ((lastOI.buyOI - firstOI.buyOI) / Math.abs(firstOI.buyOI || 1) * 100);
        
        statCards[0].title = `📊 راهنمای OI خرید:\n━━━━━━━━━━━━━━━\n` +
            `• مقدار فعلی: ${lastOI.buyOI.toFixed(3)}\n` +
            `• تغییر روزانه: ${buyChangeDay.toFixed(1)}%\n` +
            `• تغییر ${displayDates.length} روزه: ${buyChangePeriod.toFixed(1)}%\n\n` +
            `✅ منفی = پول هوشمند خریدار\n❌ مثبت = پول هوشمند فروشنده`;
    }

    // Tooltip برای OI فروش
    if (statCards[1]) {
        const sellChangeDay = previousOI ? 
            ((lastOI.sellOI - previousOI.sellOI) / Math.abs(previousOI.sellOI || 1) * 100) : 0;
        const sellChangePeriod = ((lastOI.sellOI - firstOI.sellOI) / Math.abs(firstOI.sellOI || 1) * 100);
        
        statCards[1].title = `📊 راهنمای OI فروش:\n━━━━━━━━━━━━━━━\n` +
            `• مقدار فعلی: ${lastOI.sellOI.toFixed(3)}\n` +
            `• تغییر روزانه: ${sellChangeDay.toFixed(1)}%\n` +
            `• تغییر ${displayDates.length} روزه: ${sellChangePeriod.toFixed(1)}%\n\n` +
            `✅ مثبت = حقیقی‌ها نمی‌فروشند\n❌ منفی = فشار فروش حقیقی‌ها`;
    }

    // Tooltip برای خالص OI
    if (statCards[2]) {
        const netChangeDay = previousOI ? 
            ((lastOI.netOI - previousOI.netOI) / Math.abs(previousOI.netOI || 1) * 100) : 0;
        const netChangePeriod = ((lastOI.netOI - firstOI.netOI) / Math.abs(firstOI.netOI || 1) * 100);
        
        statCards[2].title = `📊 راهنمای خالص OI:\n━━━━━━━━━━━━━━━\n` +
            `• مقدار فعلی: ${lastOI.netOI.toFixed(3)}\n` +
            `• تغییر روزانه: ${netChangeDay.toFixed(1)}%\n` +
            `• تغییر ${displayDates.length} روزه: ${netChangePeriod.toFixed(1)}%\n\n` +
            `✅ منفی = قدرت خرید\n❌ مثبت = فشار فروش`;
    }

    // Tooltip برای روند
    if (statCards[3]) {
        const trend = this.analyzeTrend();
        statCards[3].title = `📊 تحلیل روند بازار:\n━━━━━━━━━━━━━━━\n` +
            `• وضعیت: ${trend.text}\n` +
            `• دوره تحلیل: ${displayDates.length} روز\n\n` +
            `💡 بر اساس میانگین متحرک و شیب خط روند`;
    }
}

 
   

    updateStats() {
        const displayDates = this.getDisplayDates();
        const lastDate = displayDates[displayDates.length - 1];
        const firstDate = displayDates[0];
        const lastOI = this.marketOI[lastDate];
        const firstOI = this.marketOI[firstDate];
        
        if (lastOI && firstOI) {
            // آمار OI خرید
            document.getElementById('buyOI').textContent = lastOI.buyOI.toFixed(3);
            const buyChange = ((lastOI.buyOI - firstOI.buyOI) / Math.abs(firstOI.buyOI || 1) * 100);
            document.getElementById('buyChange').textContent = 
                `${buyChange > 0 ? '📈' : '📉'} ${Math.abs(buyChange).toFixed(1)}%`;
            document.getElementById('buyChange').className =
    `stat-change ${buyChange < 0 ? 'positive' : 'negative'}`;
            
            // آمار OI فروش
            document.getElementById('sellOI').textContent = lastOI.sellOI.toFixed(3);
            const sellChange = ((lastOI.sellOI - firstOI.sellOI) / Math.abs(firstOI.sellOI || 1) * 100);
            document.getElementById('sellChange').textContent = 
                `${sellChange > 0 ? '📈' : '📉'} ${Math.abs(sellChange).toFixed(1)}%`;
            document.getElementById('sellChange').className = 
    `stat-change ${sellChange > 0 ? 'positive' : 'negative'}`;
            
            // آمار خالص
            document.getElementById('netOI').textContent = lastOI.netOI.toFixed(3);
            const netChange = ((lastOI.netOI - firstOI.netOI) / Math.abs(firstOI.netOI || 1) * 100);
            document.getElementById('netChange').textContent = 
                `${netChange > 0 ? '📈' : '📉'} ${Math.abs(netChange).toFixed(1)}%`;
           document.getElementById('netChange').className =
    `stat-change ${lastOI.netOI < 0 ? 'positive' : 'negative'}`;
            
            // روند کلی بر اساس تمام روزهای نمایشی
            const trend = this.analyzeTrend();
            document.getElementById('trend').textContent = trend.text;
            document.getElementById('trend').className = `stat-value ${trend.class}`;
            
            // بروزرسانی متن "بر اساس X روز"
            document.getElementById('trendInfo').textContent = `بر اساس ${displayDates.length} روز`;
        }
    }
	

    analyzeTrend() {
        const displayDates = this.getDisplayDates();
        const values = displayDates.map(d => this.marketOI[d]?.netOI || 0);
        const lastValue = values[values.length - 1];
        const avgValue = values.reduce((a, b) => a + b, 0) / values.length;
        
        // محاسبه شیب روند
        let trendSlope = 0;
        if (values.length > 1) {
            const firstHalf = values.slice(0, Math.floor(values.length / 2));
            const secondHalf = values.slice(Math.floor(values.length / 2));
            const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
            const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
            trendSlope = avgSecond - avgFirst;
        }
        
        if (lastValue > 0.05 && trendSlope > 0.02) {
            return { text: '🚀 صعودی قوی', class: 'positive' };
        } else if (lastValue > 0 || (avgValue > 0 && trendSlope > 0)) {
            return { text: '📈 صعودی', class: 'positive' };
        } else if (Math.abs(lastValue) < 0.02 && Math.abs(trendSlope) < 0.01) {
            return { text: '➖ خنثی', class: '' };
        } else if (lastValue < -0.05 && trendSlope < -0.02) {
            return { text: '💥 نزولی شدید', class: 'negative' };
        } else {
            return { text: '📉 نزولی', class: 'negative' };
        }
    }

    formatDate(dateStr) {
        if (dateStr.length === 8) {
            return `${dateStr.slice(4,6)}/${dateStr.slice(6,8)}`;
        }
        return dateStr;
    }
        addTooltips() {
        const cards = document.querySelectorAll('.stats-card');
        cards.forEach(card => {
            const tooltip = card.querySelector('.tooltip-text');
            if (!tooltip) return;
            
            card.addEventListener('mouseenter', (e) => {
                tooltip.style.opacity = '1';
                tooltip.style.visibility = 'visible';
            });
            
            card.addEventListener('mouseleave', (e) => {
                tooltip.style.opacity = '0';
                tooltip.style.visibility = 'hidden';
            });
        });
    }

}

// شروع برنامه
document.addEventListener('DOMContentLoaded', () => {
        if (window.Chart) {
        Chart.defaults.font.family = 'Vazirmatn';
        Chart.defaults.plugins.tooltip.rtl = true;
        Chart.defaults.plugins.tooltip.textDirection = 'rtl';
    }
    console.log('🚀 شروع تحلیل داده‌ها...');
    const analysis = new MarketOIAnalysis();
    analysis.init();
});
