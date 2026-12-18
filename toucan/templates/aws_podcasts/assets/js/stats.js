/******/ (function() { // webpackBootstrap
/**
 * Podcast Analytics Dashboard
 * Fetches analytics.json and renders Chart.js visualizations.
 */

// Country flag emoji lookup
const countryFlags = {
  FR: '🇫🇷',
  BE: '🇧🇪',
  CH: '🇨🇭',
  CA: '🇨🇦',
  MA: '🇲🇦',
  TN: '🇹🇳',
  DZ: '🇩🇿',
  LU: '🇱🇺',
  SN: '🇸🇳',
  CI: '🇨🇮',
  DE: '🇩🇪',
  US: '🇺🇸',
  GB: '🇬🇧',
  NL: '🇳🇱',
  ES: '🇪🇸',
  IT: '🇮🇹',
  PT: '🇵🇹',
  JP: '🇯🇵',
  XX: '🌍'
};
const AWS_ORANGE = '#FF9900';
const AWS_DARK = '#232F3E';
function getChartColors() {
  const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
  return {
    primary: AWS_ORANGE,
    secondary: isDark ? '#ff990066' : '#ff990033',
    text: isDark ? '#e0e0e0' : '#333333',
    grid: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
    line: isDark ? '#66b2ff' : '#0066cc'
  };
}
function formatNumber(n) {
  return new Intl.NumberFormat('fr-FR').format(n);
}
async function loadAnalytics() {
  try {
    // Try relative URL first (works in production where page and data share same origin)
    // Falls back to absolute URL for local development
    let url = '../data/analytics.json';

    // If on localhost, fetch from production CloudFront
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      url = 'https://podcast.stormacq.net/awsfr/data/analytics.json';
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (err) {
    console.error('Failed to load analytics:', err);
    document.getElementById('kpi-7d').textContent = 'Erreur';
    document.getElementById('kpi-30d').textContent = '—';
    document.getElementById('kpi-month').textContent = '—';
    document.getElementById('kpi-audience').textContent = '—';
    return null;
  }
}

/**
 * Last `days` calendar days ending at the latest date present in dailyDownloads
 * (inclusive). Days without data count as 0. Returns [{date, downloads}].
 */
function lastNDays(dailyData, days) {
  if (!dailyData.length) return [];
  const byDate = new Map(dailyData.map(d => [d.date, d.downloads]));
  const end = new Date(dailyData.map(d => d.date).sort().pop() + 'T00:00:00Z');
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(end.getTime() - i * 86400000).toISOString().slice(0, 10);
    out.push({
      date,
      downloads: byDate.get(date) || 0
    });
  }
  return out;
}
function sumDownloads(series) {
  return series.reduce((s, d) => s + d.downloads, 0);
}
function renderKPIs(data) {
  const colors = getChartColors();
  const genDate = new Date(data.generatedAt);
  const dateStr = genDate.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long'
  });

  // Card 1: Downloads last 7 days + sparkline
  // Computed from the daily series; falls back to the precomputed summary if absent
  const daily = data.dailyDownloads || [];
  const last7 = lastNDays(daily, 7);
  const last30 = lastNDays(daily, 30);
  document.getElementById('kpi-7d').textContent = formatNumber(last7.length ? sumDownloads(last7) : data.summary.totalDownloads7d);
  document.getElementById('kpi-7d-date').textContent = `as of ${dateStr}`;
  renderSparkline('spark-7d', last7, colors);

  // Card 2: Downloads last 30 days + sparkline
  document.getElementById('kpi-30d').textContent = formatNumber(last30.length ? sumDownloads(last30) : data.summary.totalDownloads30d);
  document.getElementById('kpi-30d-date').textContent = `as of ${dateStr}`;
  renderSparkline('spark-30d', last30, colors);

  // Card 3: Current month downloads + monthly bars
  document.getElementById('kpi-month').textContent = formatNumber(data.summary.currentMonthDownloads);
  const monthName = new Date(data.summary.currentMonth + '-15').toLocaleDateString('fr-FR', {
    month: 'long'
  });
  document.getElementById('kpi-month-date').textContent = `in ${monthName} (so far)`;
  const recentMonthsDl = (data.monthlyDownloads || []).slice(-4);
  renderMiniBars('bars-month', recentMonthsDl.map(m => m.count), recentMonthsDl.map(m => m.month), colors);

  // Card 4: Previous month audience + monthly bars
  document.getElementById('kpi-audience').textContent = formatNumber(data.summary.previousMonthListeners);
  const prevMonthName = new Date(data.summary.previousMonth + '-15').toLocaleDateString('fr-FR', {
    month: 'long'
  });
  document.getElementById('kpi-audience-date').textContent = `in ${prevMonthName}`;
  const recentMonthsLi = (data.monthlyListeners || []).slice(-4);
  renderMiniBars('bars-audience', recentMonthsLi.map(m => m.count), recentMonthsLi.map(m => m.month), colors);

  // Generated at timestamp
  const genAt = document.getElementById('generated-at');
  if (genAt) {
    genAt.textContent = `Dernière mise à jour : ${genDate.toLocaleDateString('fr-FR')} à ${genDate.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;
  }
}
function renderSparkline(canvasId, dailyData, colors) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !dailyData.length) return;
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: dailyData.map(d => d.date),
      datasets: [{
        data: dailyData.map(d => d.downloads),
        borderColor: colors.primary,
        borderWidth: 1.5,
        fill: false,
        pointRadius: 0,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          enabled: false
        }
      },
      scales: {
        x: {
          display: false
        },
        y: {
          display: false
        }
      },
      animation: false
    }
  });
}
function renderMiniBars(canvasId, values, labels, colors) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !values.length) return;

  // Format month labels for display
  const monthLabels = labels.map(m => {
    const d = new Date(m + '-15');
    return d.toLocaleDateString('fr-FR', {
      month: 'short'
    });
  });

  // Get the parent card's number and date elements
  const card = ctx.closest('.kpi-card');
  const numberEl = card.querySelector('.kpi-card__number');
  const dateEl = card.querySelector('.kpi-card__date');
  const originalNumber = numberEl.textContent;
  const originalDate = dateEl.textContent;
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: monthLabels,
      datasets: [{
        data: values,
        backgroundColor: colors.primary + '99',
        hoverBackgroundColor: colors.primary,
        borderRadius: 2,
        barPercentage: 0.85
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          enabled: false
        }
      },
      scales: {
        x: {
          display: false
        },
        y: {
          display: false
        }
      },
      animation: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      onHover: (event, elements) => {
        if (elements.length > 0) {
          const idx = elements[0].index;
          numberEl.textContent = formatNumber(values[idx]);
          dateEl.textContent = `in ${monthLabels[idx]}`;
        } else {
          numberEl.textContent = originalNumber;
          dateEl.textContent = originalDate;
        }
      }
    }
  });
  ctx.addEventListener('mouseleave', () => {
    numberEl.textContent = originalNumber;
    dateEl.textContent = originalDate;
  });
}
function renderMonthlyDownloads(data) {
  const colors = getChartColors();
  const ctx = document.getElementById('chart-monthly-downloads');
  if (!ctx) return;
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.monthlyDownloads.map(d => d.month),
      datasets: [{
        label: 'Downloads',
        data: data.monthlyDownloads.map(d => d.count),
        backgroundColor: colors.secondary,
        borderColor: colors.primary,
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: {
          ticks: {
            color: colors.text
          },
          grid: {
            color: colors.grid
          }
        },
        y: {
          ticks: {
            color: colors.text
          },
          grid: {
            color: colors.grid
          },
          beginAtZero: true
        }
      }
    }
  });
}
function renderMonthlyListeners(data) {
  const colors = getChartColors();
  const ctx = document.getElementById('chart-monthly-listeners');
  if (!ctx) return;
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.monthlyListeners.map(d => d.month),
      datasets: [{
        label: 'Auditeurs uniques',
        data: data.monthlyListeners.map(d => d.count),
        borderColor: colors.line,
        backgroundColor: colors.line + '33',
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: {
          ticks: {
            color: colors.text
          },
          grid: {
            color: colors.grid
          }
        },
        y: {
          ticks: {
            color: colors.text
          },
          grid: {
            color: colors.grid
          },
          beginAtZero: true
        }
      }
    }
  });
}
function renderTopEpisodes(data) {
  const colors = getChartColors();
  const ctx = document.getElementById('chart-top-episodes');
  if (!ctx) return;
  const episodes = data.episodeDownloads.slice(0, 25);
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: episodes.map(e => `Ep ${e.episode}${e.title ? ' - ' + e.title.substring(0, 30) : ''}`),
      datasets: [{
        label: 'Downloads',
        data: episodes.map(e => e.totalDownloads),
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        borderWidth: 1
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: {
          ticks: {
            color: colors.text
          },
          grid: {
            color: colors.grid
          },
          beginAtZero: true
        },
        y: {
          ticks: {
            color: colors.text,
            font: {
              size: 11
            }
          },
          grid: {
            display: false
          }
        }
      }
    }
  });
}

/**
 * Per-episode downloads over the same 30-day window as the "last 30 days" KPI
 * (lastNDays on dailyDownloads). Requires data.dailyEpisodeDownloads:
 * [{date: 'YYYY-MM-DD', episodes: {'<episode>': <downloads>}}].
 * Returns null when that field is absent.
 */
function computeTopEpisodes30d(data) {
  if (!Array.isArray(data.dailyEpisodeDownloads)) return null;
  const window = new Set(lastNDays(data.dailyDownloads || [], 30).map(d => d.date));
  const totals = new Map();
  data.dailyEpisodeDownloads.forEach(day => {
    if (!window.has(day.date)) return;
    Object.entries(day.episodes || {}).forEach(([ep, count]) => {
      totals.set(Number(ep), (totals.get(Number(ep)) || 0) + count);
    });
  });
  const titles = new Map((data.episodeDownloads || []).map(e => [e.episode, e.title]));
  return [...totals.entries()].map(([episode, downloads]) => ({
    episode,
    title: data.episodeTitles && data.episodeTitles[String(episode)] || titles.get(episode) || '',
    downloads
  })).sort((a, b) => b.downloads - a.downloads || b.episode - a.episode).slice(0, 25);
}
function renderTopEpisodes30d(data) {
  const colors = getChartColors();
  const ctx = document.getElementById('chart-top-episodes-30d');
  if (!ctx) return;
  const episodes = computeTopEpisodes30d(data);
  if (!episodes || !episodes.length) {
    document.getElementById('top-episodes-30d-container').classList.add('d-none');
    document.getElementById('top-episodes-30d-empty').classList.remove('d-none');
    return;
  }
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: episodes.map(e => `Ep ${e.episode}${e.title ? ' - ' + e.title.substring(0, 30) : ''}`),
      datasets: [{
        label: 'Downloads',
        data: episodes.map(e => e.downloads),
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        borderWidth: 1
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: {
          ticks: {
            color: colors.text
          },
          grid: {
            color: colors.grid
          },
          beginAtZero: true
        },
        y: {
          ticks: {
            color: colors.text,
            font: {
              size: 11
            }
          },
          grid: {
            display: false
          }
        }
      }
    }
  });
}
function renderCountries(data) {
  const tbody = document.querySelector('#table-countries tbody');
  if (!tbody || !data.topCountries) return;
  const total = data.topCountries.reduce((s, c) => s + c.count, 0);
  tbody.innerHTML = data.topCountries.slice(0, 10).map(c => {
    const flag = countryFlags[c.countryCode] || '🌍';
    const pct = (c.count / total * 100).toFixed(1);
    return `<tr><td>${flag} ${c.countryCode}</td><td>${formatNumber(c.count)}</td><td>${pct}%</td></tr>`;
  }).join('');
}
function renderOP3Comparison(data) {
  const tbody = document.querySelector('#table-op3-comparison tbody');
  if (!tbody) return;
  if (!data.op3Comparison) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-muted">Données OP3 non disponibles</td></tr>';
    return;
  }
  const op3 = data.op3Comparison;
  const rows = [];

  // Downloads 30d comparison
  const cfDl = data.summary.totalDownloads30d;
  const op3Dl = op3.monthlyDownloads30d;
  rows.push(makeComparisonRow('Downloads (30j)', cfDl, op3Dl));

  // Weekly avg
  if (op3.weeklyAvgDownloads) {
    const cfWeekly = Math.round(cfDl / 4.3);
    rows.push(makeComparisonRow('Moy. hebdo', cfWeekly, op3.weeklyAvgDownloads));
  }

  // Per-episode comparisons (top 5)
  if (op3.episodeDownloads && data.episodeDownloads) {
    op3.episodeDownloads.slice(0, 5).forEach(opEp => {
      const cfEp = data.episodeDownloads.find(e => e.episode === opEp.episode);
      if (cfEp) {
        rows.push(makeComparisonRow(`Ep ${opEp.episode} (total)`, cfEp.totalDownloads, opEp.op3DownloadsAll));
      }
    });
  }
  tbody.innerHTML = rows.join('');
}
function makeComparisonRow(label, cfValue, op3Value) {
  if (!cfValue || !op3Value) return '';
  const diff = (cfValue - op3Value) / op3Value * 100;
  const sign = diff >= 0 ? '+' : '';
  const icon = Math.abs(diff) < 10 ? '✅' : '⚠️';
  return `<tr><td>${label}</td><td>${formatNumber(cfValue)}</td><td>${formatNumber(op3Value)}</td><td>${icon} ${sign}${diff.toFixed(1)}%</td></tr>`;
}

// Init
document.addEventListener('DOMContentLoaded', async () => {
  const data = await loadAnalytics();
  if (!data) return;
  renderKPIs(data);
  renderMonthlyDownloads(data);
  renderMonthlyListeners(data);
  renderTopEpisodes30d(data);
  renderTopEpisodes(data);
  renderCountries(data);
  renderOP3Comparison(data);
});
/******/ })()
;