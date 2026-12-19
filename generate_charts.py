#!/usr/bin/env python3
"""
Generate minimal, pure-Devanagari Sanskrit Varnamala study charts
(individual PDF + PNG per title, plus a combined multi-page PDF).
Uses rock-solid table/block layout tuned for WeasyPrint + HarfBuzz Devanagari shaping.
"""

import os
import subprocess
import tempfile
from pathlib import Path

BASE_DIR = Path("/Users/samarthpusalkar/SamskritLearning")
PDF_DIR = BASE_DIR / "pdf"
IMG_DIR = BASE_DIR / "images"

CSS = """
@page {
    size: 1180px 830px;
    margin: 0;
}

* {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}

body {
    font-family: 'Shobhika', 'Tiro Devanagari Sanskrit', serif;
    background: #FAF8F4;
    color: #1D1B18;
}

.page {
    width: 1180px;
    height: 830px;
    padding: 36px 46px 32px 46px;
    background: #FAF8F4;
    position: relative;
    page-break-after: always;
    break-after: page;
    overflow: hidden;
}

.page:last-child {
    page-break-after: auto;
    break-after: auto;
}

.frame {
    position: absolute;
    top: 15px;
    right: 15px;
    bottom: 15px;
    left: 15px;
    border: 1.5px solid #E2DCD0;
    border-radius: 14px;
}

/* Header table (never wraps unexpectedly) */
.header-tbl {
    width: 100%;
    border-collapse: collapse;
    border-bottom: 2px solid #DDD6C8;
    margin-bottom: 16px;
}

.header-tbl td {
    padding-bottom: 11px;
    vertical-align: bottom;
}

.num-badge {
    display: inline-block;
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 17px;
    font-weight: 600;
    color: #8C4A22;
    background: #F3E8DC;
    border: 1px solid #E2CDB8;
    padding: 2px 12px;
    border-radius: 999px;
    vertical-align: middle;
    margin-right: 12px;
}

.title {
    display: inline;
    font-family: 'Shobhika', serif;
    font-size: 38px;
    font-weight: 700;
    color: #1A1815;
    white-space: nowrap;
    vertical-align: middle;
}

.subtitle {
    text-align: right;
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 18px;
    font-weight: 500;
    color: #5C554B;
    white-space: nowrap;
}

/* Fixed-position footer at bottom of every page */
.footer-tbl {
    position: absolute;
    left: 46px;
    right: 46px;
    bottom: 28px;
    width: 1088px;
    border-collapse: collapse;
    border-top: 1px solid #E4DED2;
}

.footer-tbl td {
    padding-top: 9px;
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 15px;
    color: #6B645A;
}

.footer-right {
    text-align: right;
}

/* Location callout strip */
.loc-strip {
    background: #F6F2E9;
    border: 1.5px solid #E0D7C5;
    border-left: 5px solid #8C4A22;
    border-radius: 10px;
    padding: 9px 16px;
    margin-bottom: 14px;
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 16px;
    color: #38332C;
}

.loc-label {
    font-weight: 700;
    color: #7D3F18;
    margin-right: 8px;
}

/* Section header */
.sec-title {
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 17px;
    font-weight: 600;
    color: #6E3B1B;
    margin-bottom: 7px;
}

.sec-sub {
    font-weight: 400;
    color: #726A5F;
    font-size: 15px;
    margin-left: 6px;
}

/* Info Banner */
.banner {
    background: #FFFDF9;
    border: 1.5px solid #DFD3BE;
    border-radius: 11px;
    padding: 12px 20px;
    margin-bottom: 14px;
}

.banner-tbl {
    width: 100%;
    border-collapse: collapse;
}

.banner-tbl td {
    vertical-align: middle;
}

/* Color codes */
.karkasha-bg {
    background: #FEF2F2 !important;
    border-color: #DF7B74 !important;
    color: #9F1C14 !important;
}

.mridu-bg {
    background: #ECFDF5 !important;
    border-color: #61B894 !important;
    color: #0E5C4E !important;
}

.anunasika-ring {
    border-bottom: 3.5px solid #7C5AA8 !important;
}

.alpaprana-bg {
    background: #EFF6FF !important;
    border-color: #6E9BE8 !important;
    color: #1B428A !important;
}

.mahaprana-bg {
    background: #FFF7ED !important;
    border-color: #DF934D !important;
    color: #9A410E !important;
}

.anunasika-bg {
    background: #F5F0FC !important;
    border-color: #9A7AC7 !important;
    color: #513182 !important;
}

.ananunasika-bg {
    background: #F6F8FA !important;
    border-color: #C4CED8 !important;
    color: #2F3B47 !important;
}

.dimmed-bg {
    background: #F4F1EA !important;
    border-color: #E7E2D8 !important;
    color: #C4BDB2 !important;
}

/* Pills & Legend */
.pill {
    display: inline-block;
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 15px;
    font-weight: 600;
    padding: 4px 13px;
    border-radius: 999px;
    border: 1.5px solid #DDD5C7;
    background: #FFFFFF;
    color: #3D3831;
    white-space: nowrap;
}

.swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 3px;
    vertical-align: middle;
    margin-right: 7px;
}

/* 5x5 Varga Matrix Table — strictly equal columns via table-layout: fixed */
.matrix {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 9px 7px;
}

.matrix th {
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 14px;
    font-weight: 600;
    color: #6D655B;
    text-align: center;
    padding-bottom: 2px;
}

.matrix th.row-head {
    text-align: left;
    padding-left: 4px;
    color: #463F37;
    font-size: 16px;
}

.matrix th.sthana-head {
    text-align: left;
    padding-left: 4px;
    color: #7A4726;
    font-size: 15px;
    font-weight: 500;
}

.matrix td {
    text-align: center;
    vertical-align: middle;
    background: #FFFFFF;
    border: 1.5px solid #DDD6C8;
    border-radius: 9px;
    height: 55px;
    font-family: 'Shobhika', serif;
    font-size: 33px;
    font-weight: 700;
    color: #1D1B18;
}

.matrix td.tall {
    height: 62px;
    font-size: 35px;
}

/* Avargiya 2-box table (never shrinks!) */
.avargiya-tbl {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 14px 0;
    margin: 6px -14px 0 -14px;
    width: calc(100% + 28px);
}

.avargiya-cell {
    background: #FFFFFF;
    border: 1.5px solid #E2DBD0;
    border-radius: 11px;
    padding: 10px 14px;
    vertical-align: middle;
}

.inner-av-tbl {
    width: 100%;
    border-collapse: collapse;
}

.inner-av-tbl td {
    vertical-align: middle;
}

.av-label {
    font-family: 'Kohinoor Devanagari', 'Mukta', sans-serif;
    font-size: 16px;
    font-weight: 600;
    color: #463F37;
    white-space: nowrap;
}

.av-tiles-cell {
    text-align: right;
    white-space: nowrap;
}

.mini-tile {
    display: inline-block;
    width: 64px;
    height: 50px;
    line-height: 50px;
    text-align: center;
    background: #FAF8F4;
    border: 1.5px solid #DDD6C8;
    border-radius: 8px;
    font-family: 'Shobhika', serif;
    font-size: 31px;
    font-weight: 700;
    color: #1D1B18;
    margin-left: 7px;
    vertical-align: middle;
}

/* Equation rows (Varna) */
.eq-box {
    background: #FFFFFF;
    border: 1.5px solid #E3DCD0;
    border-radius: 11px;
    padding: 10px 20px;
    margin-bottom: 10px;
}

.eq-tbl {
    width: 100%;
    border-collapse: collapse;
}

.eq-tbl td {
    vertical-align: middle;
}

.eq-word {
    font-family: 'Shobhika', serif;
    font-size: 34px;
    font-weight: 700;
    color: #8C4A22;
    width: 138px;
}

.eq-arrow {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 22px;
    color: #9A9286;
    width: 34px;
    text-align: center;
}

.part-chip {
    display: inline-block;
    font-family: 'Shobhika', serif;
    font-size: 28px;
    font-weight: 700;
    background: #FAF8F4;
    border: 1.5px solid #DDD5C7;
    border-radius: 8px;
    padding: 2px 11px;
    color: #1D1B18;
    vertical-align: middle;
}

.part-chip.vowel {
    background: #FEF6EC;
    border-color: #E3BD92;
    color: #8C4517;
}

.part-chip.ayoga {
    background: #F4F0FA;
    border-color: #C7B5E0;
    color: #543682;
}

.part-plus {
    display: inline-block;
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 19px;
    color: #9C9488;
    margin: 0 6px;
    vertical-align: middle;
}

.count-pill {
    display: inline-block;
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 16px;
    font-weight: 600;
    color: #5D564C;
    background: #F4F0E8;
    padding: 4px 14px;
    border-radius: 999px;
    white-space: nowrap;
}

/* 3-col summary table */
.three-tbl {
    width: calc(100% + 28px);
    margin: 0 -14px;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 14px 0;
}

.summary-td {
    background: #FFFFFF;
    border: 1.5px solid #E3DCD0;
    border-radius: 11px;
    padding: 13px 18px;
    vertical-align: top;
}

.summary-title {
    font-family: 'Shobhika', serif;
    font-size: 24px;
    font-weight: 700;
    color: #1D1B18;
    margin-bottom: 2px;
}

.summary-count {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 15px;
    font-weight: 600;
    color: #8C4A22;
    margin-bottom: 3px;
}

.summary-desc {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 15px;
    color: #5E574D;
    margin-bottom: 6px;
}

.summary-ex {
    font-family: 'Shobhika', serif;
    font-size: 22px;
    color: #2E2B26;
}

/* Matra 8x2 table */
.matra-tbl {
    width: calc(100% + 16px);
    margin: 0 -8px;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 8px 8px;
}

.matra-td {
    background: #FFFFFF;
    border: 1.5px solid #E2DBD0;
    border-radius: 10px;
    padding: 7px 4px 9px 4px;
    text-align: center;
    vertical-align: middle;
}

.matra-top {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 14px;
    color: #776F64;
    margin-bottom: 2px;
}

.matra-main {
    font-family: 'Shobhika', serif;
    font-size: 35px;
    font-weight: 700;
    color: #1D1B18;
    line-height: 1.15;
}

/* Swar rows */
.swar-box {
    background: #FFFFFF;
    border: 1.5px solid #E3DCD0;
    border-radius: 11px;
    padding: 10px 18px;
    margin-bottom: 9px;
}

.swar-tbl {
    width: 100%;
    border-collapse: collapse;
}

.swar-tbl td {
    vertical-align: middle;
}

.swar-meta {
    width: 245px;
}

.swar-title {
    font-family: 'Shobhika', serif;
    font-size: 22px;
    font-weight: 700;
    color: #1D1B18;
}

.swar-sub {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 14px;
    color: #6B645A;
}

.swar-tile {
    display: inline-block;
    min-width: 82px;
    height: 62px;
    background: #FAF8F4;
    border: 1.5px solid #DDD5C7;
    border-radius: 9px;
    text-align: center;
    vertical-align: middle;
    margin-right: 10px;
    padding: 4px 10px;
}

.swar-char {
    display: block;
    font-family: 'Shobhika', serif;
    font-size: 33px;
    font-weight: 700;
    color: #1D1B18;
    line-height: 1.15;
}

.swar-note {
    display: block;
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 12px;
    color: #70685D;
    line-height: 1.1;
}

.swar-idx {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 11px;
    color: #9A8F80;
    display: block;
    line-height: 1;
}

/* 4-card Hero Table (Antastha & Ushma) */
.hero-tbl {
    width: calc(100% + 36px);
    margin: 12px -18px 18px -18px;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 18px 0;
}

.hero-td {
    background: #FFFFFF;
    border: 2px solid #DED7C9;
    border-radius: 15px;
    padding: 26px 14px 22px 14px;
    text-align: center;
    vertical-align: middle;
}

.hero-char {
    font-family: 'Shobhika', serif;
    font-size: 84px;
    font-weight: 700;
    line-height: 1.12;
    margin-bottom: 10px;
}

.hero-sthana {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 21px;
    font-weight: 600;
    color: #3D3831;
    margin-bottom: 8px;
}

.hero-sub {
    font-family: 'Shobhika', serif;
    font-size: 23px;
    color: #6B645A;
}

/* Master Map (Chart 11) compact styles */
.map-swar-box {
    background: #FFFFFF;
    border: 1.5px solid #E2D9C9;
    border-radius: 10px;
    padding: 8px 14px;
    margin-bottom: 10px;
}

.map-chip {
    display: inline-block;
    width: 48px;
    height: 40px;
    line-height: 40px;
    text-align: center;
    background: #FAF8F4;
    border: 1.5px solid #DDD5C7;
    border-radius: 7px;
    font-family: 'Shobhika', serif;
    font-size: 26px;
    font-weight: 700;
    margin-right: 4px;
    vertical-align: middle;
}

.map-chip.dirgha {
    background: #FFFDF8;
    border-color: #DFC8A6;
}

.map-chip.samyukta {
    background: #FEF5EB;
    border-color: #E0BA90;
}

.map-chip.ayoga {
    background: #F4F0FA;
    border-color: #C7B5E0;
    color: #4E3178;
}

.map-matrix {
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 8px 6px;
}

.map-matrix th {
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 13px;
    font-weight: 600;
    text-align: center;
    padding: 4px 2px;
    border-radius: 7px;
    line-height: 1.3;
}

.map-matrix th.map-row-h {
    text-align: left;
    padding-left: 6px;
    font-size: 14px;
    color: #463F37;
    background: transparent;
}

.map-matrix td {
    position: relative;
    text-align: center;
    vertical-align: middle;
    border: 1.5px solid #DDD6C8;
    border-radius: 8px;
    height: 46px;
    font-family: 'Shobhika', serif;
    font-size: 29px;
    font-weight: 700;
}

.prana-tag {
    position: absolute;
    top: 3px;
    right: 5px;
    font-family: 'Kohinoor Devanagari', sans-serif;
    font-size: 10px;
    font-weight: 700;
    line-height: 1.2;
    padding: 1px 4px;
    border-radius: 4px;
}

.prana-alpa {
    background: #DBEAFE;
    color: #1B428A;
}

.prana-maha {
    background: #FFEDD5;
    color: #9A410E;
}
"""

def page_shell(num_dev: str, title: str, subtitle: str, body_html: str, footer_left: str, footer_right: str) -> str:
    return f"""
<div class="page">
  <div class="frame"></div>
  <table class="header-tbl">
    <tr>
      <td><span class="num-badge">{num_dev}</span><span class="title">{title}</span></td>
      <td class="subtitle">{subtitle}</td>
    </tr>
  </table>
  {body_html}
  <table class="footer-tbl">
    <tr>
      <td>{footer_left}</td>
      <td class="footer-right">{footer_right}</td>
    </tr>
  </table>
</div>
"""

def wrap_html(pages_html: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="sa">
<head>
<meta charset="utf-8">
<style>{CSS}</style>
</head>
<body>
{pages_html}
</body>
</html>
"""

VARGAS = [
    ("कवर्गः", "कण्ठ्याः (कण्ठः)", "कण्ठः", ["क्", "ख्", "ग्", "घ्", "ङ्"]),
    ("चवर्गः", "तालव्याः (तालु)", "तालु", ["च्", "छ्", "ज्", "झ्", "ञ्"]),
    ("टवर्गः", "मूर्धन्याः (मूर्धा)", "मूर्धा", ["ट्", "ठ्", "ड्", "ढ्", "ण्"]),
    ("तवर्गः", "दन्त्याः (दन्ताः)", "दन्ताः", ["त्", "थ्", "द्", "ध्", "न्"]),
    ("पवर्गः", "ओष्ठ्याः (ओष्ठौ)", "ओष्ठौ", ["प्", "फ्", "ब्", "भ्", "म्"]),
]

ANTASTHA = ["य्", "र्", "ल्", "व्"]
USHMA = ["श्", "ष्", "स्", "ह्"]


# ---------------------------------------------------------------------------
# 1. वर्णः (Varna as phonetics)
# ---------------------------------------------------------------------------
def build_01_varna() -> str:
    body = """
    <div class="banner">
      <span style="font-family:'Shobhika',serif; font-size:26px; color:#2C261F;">
        <strong>वर्णः</strong> — उच्चारितः लघुतमः मूलध्वनिः, यस्य विभागः न शक्यते।
      </span>
    </div>

    <div class="sec-title">वर्णविच्छेदः <span class="sec-sub">(ध्वनिविभाग-उदाहरणानि)</span></div>

    <div class="eq-box">
      <table class="eq-tbl"><tr>
        <td class="eq-word">रामः</td>
        <td class="eq-arrow">→</td>
        <td>
          <span class="part-chip">र्</span><span class="part-plus">+</span>
          <span class="part-chip vowel">आ</span><span class="part-plus">+</span>
          <span class="part-chip">म्</span><span class="part-plus">+</span>
          <span class="part-chip vowel">अ</span><span class="part-plus">+</span>
          <span class="part-chip ayoga">ः</span>
        </td>
        <td style="text-align:right;"><span class="count-pill">५ वर्णाः</span></td>
      </tr></table>
    </div>

    <div class="eq-box">
      <table class="eq-tbl"><tr>
        <td class="eq-word">कमलम्</td>
        <td class="eq-arrow">→</td>
        <td>
          <span class="part-chip">क्</span><span class="part-plus">+</span>
          <span class="part-chip vowel">अ</span><span class="part-plus">+</span>
          <span class="part-chip">म्</span><span class="part-plus">+</span>
          <span class="part-chip vowel">अ</span><span class="part-plus">+</span>
          <span class="part-chip">ल्</span><span class="part-plus">+</span>
          <span class="part-chip vowel">अ</span><span class="part-plus">+</span>
          <span class="part-chip">म्</span>
        </td>
        <td style="text-align:right;"><span class="count-pill">७ वर्णाः</span></td>
      </tr></table>
    </div>

    <div class="eq-box" style="margin-bottom:16px;">
      <table class="eq-tbl"><tr>
        <td class="eq-word">कः</td>
        <td class="eq-arrow">→</td>
        <td>
          <span class="part-chip">क्</span><span class="part-plus">+</span>
          <span class="part-chip vowel">अ</span><span class="part-plus">+</span>
          <span class="part-chip ayoga">ः</span>
        </td>
        <td style="text-align:right;"><span class="count-pill">३ वर्णाः</span></td>
      </tr></table>
    </div>

    <div class="sec-title">वर्णमाला-क्रमः <span class="sec-sub">(आहत्य ४८ — स्थानक्रमेण)</span></div>
    <table class="three-tbl">
      <tr>
        <td class="summary-td" style="border-top:4px solid #C67D3B;">
          <div class="summary-title">१. स्वराः (अच्)</div>
          <div class="summary-count">१३ वर्णाः • स्थानम् १–१३</div>
          <div class="summary-desc">स्वतन्त्रोच्चारिताः ध्वनयः</div>
          <div class="summary-ex">अ, आ, इ ... ओ, औ</div>
        </td>
        <td class="summary-td" style="border-top:4px solid #7C5AA8;">
          <div class="summary-title">२. अयोगवाहाः</div>
          <div class="summary-count">२ मुख्यौ • स्थानम् १४–१५</div>
          <div class="summary-desc">स्वरानुगामिनः ध्वनयः</div>
          <div class="summary-ex">अं (ं), अः (ः)</div>
        </td>
        <td class="summary-td" style="border-top:4px solid #2F5D8A;">
          <div class="summary-title">३. व्यञ्जनानि (हल्)</div>
          <div class="summary-count">३३ वर्णाः • स्थानम् १६–४८</div>
          <div class="summary-desc">स्वरसाहाय्येन उच्चारितानि</div>
          <div class="summary-ex">क्, ख्, ग् ... स्, ह्</div>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "०१", "वर्णः", "ध्वनिरूपम् (लघुतमः उच्चारण-ध्वनिः)",
        body,
        "संस्कृतवर्णपरिचयः", "वर्णः = ध्वनिः (१३ + २ + ३३ = ४८)"
    )


# ---------------------------------------------------------------------------
# 2. अक्षरम् (Akshara as script symbol)
# ---------------------------------------------------------------------------
def build_02_akshara() -> str:
    row1 = [
        ("अ (स्वतः)", "क"), ("आ (ा)", "का"), ("इ (ि)", "कि"), ("ई (ी)", "की"),
        ("उ (ु)", "कु"), ("ऊ (ू)", "कू"), ("ऋ (ृ)", "कृ"), ("ॠ (ॄ)", "कॄ"),
    ]
    row2 = [
        ("ऌ (ॢ)", "कॢ"), ("ए (े)", "के"), ("ऐ (ै)", "कै"), ("ओ (ो)", "को"),
        ("औ (ौ)", "कौ"), ("अं (ं)", "कं"), ("अः (ः)", "कः"), ("हलन्त् (्)", "क्"),
    ]
    def mk_row(items):
        return "<tr>" + "".join(
            f'<td class="matra-td"><div class="matra-top">{t}</div><div class="matra-main">{m}</div></td>'
            for t, m in items
        ) + "</tr>"

    body = f"""
    <div class="banner" style="padding:12px 20px;">
      <table class="banner-tbl"><tr>
        <td style="width:110px; font-family:'Shobhika',serif; font-size:34px; font-weight:700; color:#8C4A22;">रामः</td>
        <td style="width:34px; text-align:center; font-size:22px; color:#9A9286;">→</td>
        <td>
          <span class="part-chip vowel">रा</span>
          <span class="part-plus">|</span>
          <span class="part-chip vowel">मः</span>
          <span class="count-pill" style="background:#F3E8DC; color:#7A3C15; margin-left:14px;">२ अक्षरे</span>
        </td>
        <td style="text-align:right; font-family:'Kohinoor Devanagari',sans-serif; font-size:16px; color:#5D564C;">
          लिपिचिह्नम् = सस्वरं व्यञ्जनं वा स्वतन्त्रः स्वरः
        </td>
      </tr></table>
    </div>

    <div class="sec-title">मात्राचिह्नानि तथा अक्षरसंयोजनम् <span class="sec-sub">(क् + स्वराः / अयोगवाहाः / हलन्त्)</span></div>
    <table class="matra-tbl" style="margin-bottom:18px;">
      {mk_row(row1)}
      {mk_row(row2)}
    </table>

    <div class="sec-title">संयुक्ताक्षराणि <span class="sec-sub">(द्वयोः व्यञ्जनयोः संयोगचिह्नम्)</span></div>
    <div class="banner" style="background:#FFFFFF; border-color:#E2DBD0; padding:14px 22px;">
      <table class="banner-tbl" style="text-align:center;">
        <tr>
          <td style="font-family:'Shobhika',serif; font-size:24px;">क् + ष् + अ = <strong style="font-size:32px; color:#8C4A22;">क्ष</strong></td>
          <td style="font-family:'Shobhika',serif; font-size:24px;">त् + र् + अ = <strong style="font-size:32px; color:#8C4A22;">त्र</strong></td>
          <td style="font-family:'Shobhika',serif; font-size:24px;">ज् + ञ् + अ = <strong style="font-size:32px; color:#8C4A22;">ज्ञ</strong></td>
          <td style="font-family:'Shobhika',serif; font-size:24px;">श् + र् + अ = <strong style="font-size:32px; color:#8C4A22;">श्र</strong></td>
        </tr>
      </table>
    </div>
    """
    return page_shell(
        "०२", "अक्षरम्", "लिपिचिह्नम् (लिखितरूपम्)",
        body,
        "न क्षरति इति अक्षरम्", "अक्षरम् = लिपिचिह्नम्"
    )


# ---------------------------------------------------------------------------
# 3. स्वराः तथा अयोगवाहाः (Swar + Ayogavaha)
# ---------------------------------------------------------------------------
def build_03_swar() -> str:
    body = """
    <div class="loc-strip">
      <span class="loc-label">वर्णमालायां स्थानम्:</span>
      स्वराः — प्रारम्भे (क्रमः १–१३) &nbsp;|&nbsp; अयोगवाहाः — स्वराणाम् अनन्तरम्, व्यञ्जनेभ्यः पूर्वम् (क्रमः १४–१५)
    </div>

    <div class="sec-title">१. स्वराः <span class="sec-sub">(आहत्य १३ — ह्रस्वाः ५ + दीर्घाः ८)</span></div>

    <div class="swar-box">
      <table class="swar-tbl"><tr>
        <td class="swar-meta">
          <div class="swar-title">ह्रस्वस्वराः (५)</div>
          <div class="swar-sub">एकमात्रिकाः • मूलस्वराः</div>
        </td>
        <td>
          <div class="swar-tile"><span class="swar-char">अ</span><span class="swar-note">कण्ठः</span></div>
          <div class="swar-tile"><span class="swar-char">इ</span><span class="swar-note">तालु</span></div>
          <div class="swar-tile"><span class="swar-char">उ</span><span class="swar-note">ओष्ठौ</span></div>
          <div class="swar-tile"><span class="swar-char">ऋ</span><span class="swar-note">मूर्धा</span></div>
          <div class="swar-tile"><span class="swar-char">ऌ</span><span class="swar-note">दन्ताः</span></div>
        </td>
      </tr></table>
    </div>

    <div class="swar-box">
      <table class="swar-tbl"><tr>
        <td class="swar-meta">
          <div class="swar-title">दीर्घस्वराः — समानाः (४)</div>
          <div class="swar-sub">द्विमात्रिकाः • सजातीयाः</div>
        </td>
        <td>
          <div class="swar-tile" style="background:#FFFDF9; border-color:#DFC8A8;"><span class="swar-char">आ</span><span class="swar-note">कण्ठः</span></div>
          <div class="swar-tile" style="background:#FFFDF9; border-color:#DFC8A8;"><span class="swar-char">ई</span><span class="swar-note">तालु</span></div>
          <div class="swar-tile" style="background:#FFFDF9; border-color:#DFC8A8;"><span class="swar-char">ऊ</span><span class="swar-note">ओष्ठौ</span></div>
          <div class="swar-tile" style="background:#FFFDF9; border-color:#DFC8A8;"><span class="swar-char">ॠ</span><span class="swar-note">मूर्धा</span></div>
        </td>
      </tr></table>
    </div>

    <div class="swar-box">
      <table class="swar-tbl"><tr>
        <td class="swar-meta">
          <div class="swar-title">संयुक्तस्वराः (४)</div>
          <div class="swar-sub">द्विमात्रिकाः दीर्घाः • सन्ध्यक्षराणि</div>
        </td>
        <td>
          <div class="swar-tile" style="min-width:104px; background:#FEF6EC; border-color:#E0BC92;"><span class="swar-char">ए</span><span class="swar-note">अ+इ • कण्ठतालु</span></div>
          <div class="swar-tile" style="min-width:104px; background:#FEF6EC; border-color:#E0BC92;"><span class="swar-char">ऐ</span><span class="swar-note">अ+ए • कण्ठतालु</span></div>
          <div class="swar-tile" style="min-width:104px; background:#FEF6EC; border-color:#E0BC92;"><span class="swar-char">ओ</span><span class="swar-note">अ+उ • कण्ठोष्ठम्</span></div>
          <div class="swar-tile" style="min-width:104px; background:#FEF6EC; border-color:#E0BC92;"><span class="swar-char">औ</span><span class="swar-note">अ+ओ • कण्ठोष्ठम्</span></div>
        </td>
      </tr></table>
    </div>

    <div class="swar-box" style="padding:8px 18px; margin-bottom:14px;">
      <table class="swar-tbl"><tr>
        <td class="swar-meta">
          <div class="swar-title" style="font-size:20px;">प्लुतस्वरः <span class="swar-sub">(त्रिमात्रिकः)</span></div>
        </td>
        <td style="font-family:'Shobhika',serif; font-size:25px; color:#2D2822;">
          अ३ , &nbsp; ओ३म् &nbsp;&nbsp;<span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#776F64;">(दीर्घतरः उच्चारणकालः)</span>
        </td>
      </tr></table>
    </div>

    <div class="sec-title" style="color:#543682;">२. अयोगवाहाः <span class="sec-sub">(क्रमः १४–१५ • स्वरानुगामिनः)</span></div>
    <table class="three-tbl">
      <tr>
        <td class="summary-td" style="background:#F8F5FC; border-color:#CFC0E3; padding:10px 16px;">
          <table class="swar-tbl"><tr>
            <td>
              <div class="swar-title" style="color:#4E3178; font-size:21px;">अनुस्वारः</div>
              <div class="swar-sub">चिह्नम् — ं • नासिका</div>
            </td>
            <td style="text-align:right;">
              <span class="mini-tile" style="background:#FFF; border-color:#C7B5E0; color:#4E3178; margin:0;">अं</span>
            </td>
          </tr></table>
        </td>
        <td class="summary-td" style="background:#F8F5FC; border-color:#CFC0E3; padding:10px 16px;">
          <table class="swar-tbl"><tr>
            <td>
              <div class="swar-title" style="color:#4E3178; font-size:21px;">विसर्गः</div>
              <div class="swar-sub">चिह्नम् — ः • कण्ठः</div>
            </td>
            <td style="text-align:right;">
              <span class="mini-tile" style="background:#FFF; border-color:#C7B5E0; color:#4E3178; margin:0;">अः</span>
            </td>
          </tr></table>
        </td>
        <td class="summary-td" style="background:#FAF8FC; border-color:#DDD3EB; padding:10px 16px;">
          <div class="swar-title" style="color:#5A4973; font-size:18px;">पारम्परिकाः</div>
          <div style="font-family:'Shobhika',serif; font-size:24px; font-weight:700; color:#4E3178; margin-top:2px;">
            अँ &nbsp; ᳵक &nbsp; ᳶप
          </div>
          <div class="swar-sub" style="font-size:12px;">अनुनासिकः • जिह्वामूलीयः • उपध्मानीयः</div>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "०३", "स्वराः तथा अयोगवाहाः", "स्वयं राजन्ते इति स्वराः (१३ + २)",
        body,
        "वर्णमालाक्रमः — अ, आ, इ, ई, उ, ऊ, ऋ, ॠ, ऌ, ए, ऐ, ओ, औ, अं, अः", "स्वराः १३ • मुख्यौ अयोगवाहौ २"
    )


# ---------------------------------------------------------------------------
# 4. व्यञ्जनानि (Vargiya + Avargiya)
# ---------------------------------------------------------------------------
def build_04_vyanjan() -> str:
    rows = []
    for name, _, _, letters in VARGAS:
        tds = "".join(f"<td>{ch}</td>" for ch in letters)
        rows.append(f'<tr><th class="row-head">{name}</th>{tds}</tr>')
    rows_html = "\n".join(rows)

    ant_html = "".join(f'<span class="mini-tile">{ch}</span>' for ch in ANTASTHA)
    ush_html = "".join(f'<span class="mini-tile">{ch}</span>' for ch in USHMA)

    body = f"""
    <div class="loc-strip">
      <span class="loc-label">वर्णमालायां स्थानम्:</span>
      व्यञ्जनानि — क्रमः १६–४८ &nbsp;|&nbsp; वर्गीयाणि (क्–म्): १६–४० (पङ्क्तयः १–५) &nbsp;|&nbsp; अवर्गीयाणि (य्–ह्): ४१–४८ (अन्ते)
    </div>

    <div class="sec-title">१. वर्गीयव्यञ्जनानि <span class="sec-sub">(२५ — पञ्च वर्गाः × पञ्च स्तम्भाः)</span></div>
    <table class="matrix">
      <colgroup>
        <col style="width:120px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head">वर्गः</th>
          <th>स्तम्भः १</th><th>स्तम्भः २</th><th>स्तम्भः ३</th><th>स्तम्भः ४</th><th>स्तम्भः ५</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <div class="sec-title" style="margin-top:10px;">२. अवर्गीयव्यञ्जनानि <span class="sec-sub">(८ — अन्तःस्थाः ४ + ऊष्माणः ४)</span></div>
    <table class="avargiya-tbl">
      <tr>
        <td class="avargiya-cell">
          <table class="inner-av-tbl"><tr>
            <td class="av-label">अन्तःस्थाः (४)<br><span style="font-weight:400; font-size:13px; color:#776F64;">स्थानम् ४१–४४</span></td>
            <td class="av-tiles-cell">{ant_html}</td>
          </tr></table>
        </td>
        <td class="avargiya-cell">
          <table class="inner-av-tbl"><tr>
            <td class="av-label">ऊष्माणः (४)<br><span style="font-weight:400; font-size:13px; color:#776F64;">स्थानम् ४५–४८</span></td>
            <td class="av-tiles-cell">{ush_html}</td>
          </tr></table>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "०४", "व्यञ्जनानि", "वर्गीयाणि (२५) + अवर्गीयाणि (८) = ३३",
        body,
        "स्वरसाहाय्येन उच्चारितानि व्यञ्जनानि (हलन्त्युक्तानि)", "२५ + ८ = ३३ व्यञ्जनानि"
    )


# ---------------------------------------------------------------------------
# 5. कर्कश-मृदु व्यञ्जनानि (Color Coded!)
# ---------------------------------------------------------------------------
def build_05_karkash_mridu() -> str:
    rows = []
    for name, _, _, letters in VARGAS:
        tds = []
        for idx, ch in enumerate(letters):
            if idx in (0, 1):
                cls = "karkasha-bg"
            elif idx == 4:
                cls = "mridu-bg anunasika-ring"
            else:
                cls = "mridu-bg"
            tds.append(f'<td class="{cls}">{ch}</td>')
        rows.append(f'<tr><th class="row-head">{name}</th>{"".join(tds)}</tr>')
    rows_html = "\n".join(rows)

    ant_html = "".join(f'<span class="mini-tile mridu-bg">{ch}</span>' for ch in ANTASTHA)
    ush_html = "".join(
        f'<span class="mini-tile {"mridu-bg" if ch == "ह्" else "karkasha-bg"}">{ch}</span>'
        for ch in USHMA
    )

    body = f"""
    <table style="width:100%; border-collapse:separate; border-spacing:10px 0; margin:0 -10px 10px -10px; width:calc(100% + 20px);">
      <tr>
        <td class="karkasha-bg" style="border:1.5px solid; border-radius:10px; padding:8px 14px; font-family:'Kohinoor Devanagari',sans-serif; font-size:15px;">
          <span class="swatch" style="background:#C2271D;"></span>
          <strong>कर्कश / कठोर (अघोष) — १३</strong> &nbsp;•&nbsp; स्थानम्: स्तम्भौ १, २ (वामभागे) + श्, ष्, स्
        </td>
        <td class="mridu-bg" style="border:1.5px solid; border-radius:10px; padding:8px 14px; font-family:'Kohinoor Devanagari',sans-serif; font-size:15px;">
          <span class="swatch" style="background:#0F7663;"></span>
          <strong>मृदु / कोमल (सघोष) — २०</strong> &nbsp;•&nbsp; स्थानम्: स्तम्भाः ३, ४, ५ (दक्षिणभागे) + य्–व्, ह्
        </td>
      </tr>
    </table>

    <table class="matrix">
      <colgroup>
        <col style="width:120px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head">वर्गः</th>
          <th style="color:#9F1C14;">१ (कर्कश)</th>
          <th style="color:#9F1C14;">२ (कर्कश)</th>
          <th style="color:#0E5C4E;">३ (मृदु)</th>
          <th style="color:#0E5C4E;">४ (मृदु)</th>
          <th style="color:#5B3A8C;">५ (मृदु • अनुनासिकः)</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <table class="avargiya-tbl" style="margin-top:10px;">
      <tr>
        <td class="avargiya-cell">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="color:#0E5C4E;">अन्तःस्थाः (४ मृदु)<br><span style="font-weight:400; font-size:13px; color:#5A857B;">स्थानम् ४१–४४</span></td>
            <td class="av-tiles-cell">{ant_html}</td>
          </tr></table>
        </td>
        <td class="avargiya-cell">
          <table class="inner-av-tbl"><tr>
            <td class="av-label">ऊष्माणः (३ कर्कश + १ मृदु)<br><span style="font-weight:400; font-size:13px; color:#776F64;">स्थानम् ४५–४८</span></td>
            <td class="av-tiles-cell">{ush_html}</td>
          </tr></table>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "०५", "कर्कश-मृदु व्यञ्जनानि", "वर्णसंकेतयुतः विभागः (१३ + २० = ३३)",
        body,
        "खर् = कर्कश (अघोषः) • हश् = मृदु (सघोषः) • ५-स्तम्भः = अनुनासिकाः", "विशेषः — ह् मृदुव्यञ्जनम् अस्ति"
    )


# ---------------------------------------------------------------------------
# 6. स्पर्शव्यञ्जनानि (Sparsha Vyanjan)
# ---------------------------------------------------------------------------
def build_06_sparsha() -> str:
    rows = []
    for name, sthana, _, letters in VARGAS:
        tds = []
        for idx, ch in enumerate(letters):
            if idx == 4:
                tds.append(f'<td class="tall anunasika-ring" style="background:#FAF7FD; border-color:#D5C5E8;">{ch}</td>')
            else:
                tds.append(f'<td class="tall">{ch}</td>')
        rows.append(
            f'<tr><th class="row-head">{name}</th><th class="sthana-head">{sthana}</th>{"".join(tds)}</tr>'
        )
    rows_html = "\n".join(rows)

    body = f"""
    <div class="loc-strip">
      <span class="loc-label">वर्णमालायां स्थानम्:</span>
      व्यञ्जनानाम् आरम्भे — <strong>क् तः म् पर्यन्तम्</strong> (क्रमः १६–४० • ५ वर्गपङ्क्तयः × ५ स्तम्भाः = २५)
    </div>

    <div class="banner" style="padding:10px 20px; margin-bottom:10px;">
      <table class="banner-tbl"><tr>
        <td style="font-family:'Shobhika',serif; font-size:25px; font-weight:700; color:#8C4A22;">कादयो मावसानाः स्पर्शाः।</td>
        <td style="text-align:right; font-family:'Kohinoor Devanagari',sans-serif; font-size:16px; color:#5D564C;">उच्चारणस्थाने जिह्वायाः पूर्णस्पर्शः</td>
      </tr></table>
    </div>

    <table class="matrix">
      <colgroup>
        <col style="width:105px;"><col style="width:170px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head">वर्गः</th>
          <th class="sthana-head">उच्चारणस्थानम्</th>
          <th>१</th><th>२</th><th>३</th><th>४</th>
          <th style="color:#5B3A8C;">५ (अनुनासिकाः)</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>
    """
    return page_shell(
        "०६", "स्पर्शव्यञ्जनानि", "क् तः म् पर्यन्तम् — २५ वर्णाः",
        body,
        "पञ्चमाः (ङ्, ञ्, ण्, न्, म्) — स्वस्थानम् + नासिका", "वर्गीयव्यञ्जनानि = स्पर्शव्यञ्जनानि"
    )


# ---------------------------------------------------------------------------
# 7. अन्तःस्थव्यञ्जनानि (Antastha Vyanjan)
# ---------------------------------------------------------------------------
def build_07_antastha() -> str:
    items = [
        ("य्", "तालव्यः", "इ → य्", "४१"),
        ("र्", "मूर्धन्यः", "ऋ → र्", "४२"),
        ("ल्", "दन्त्यः", "ऌ → ल्", "४३"),
        ("व्", "दन्तोष्ठ्यः", "उ → व्", "४४"),
    ]
    cards = "".join(
        f"""
        <td class="hero-td" style="border-color:#9ECDBB; background:#FCFDFC;">
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6D8A7E; margin-bottom:6px;">क्रमः {num}</div>
          <div class="hero-char" style="color:#0E5C4E;">{ch}</div>
          <div class="hero-sthana">{sthana}</div>
          <div class="hero-sub">{rel}</div>
        </td>
        """
        for ch, sthana, rel, num in items
    )

    body = f"""
    <div class="loc-strip">
      <span class="loc-label">वर्णमालायां स्थानम्:</span>
      स्पर्शव्यञ्जनेभ्यः (<strong>म्</strong>) अनन्तरम्, ऊष्मभ्यः (<strong>श्</strong>) पूर्वम् — अवर्गीय-प्रथमपङ्क्तिः (क्रमः ४१–४४)
    </div>

    <div class="banner">
      <table class="banner-tbl"><tr>
        <td style="font-family:'Shobhika',serif; font-size:26px; font-weight:700; color:#0E5C4E;">यणो ऽन्तःस्थाः।</td>
        <td style="text-align:right; font-family:'Kohinoor Devanagari',sans-serif; font-size:16px; color:#5D564C;">स्वर-व्यञ्जनयोः अन्तः (मध्ये) स्थिताः — अर्धस्वराः</td>
      </tr></table>
    </div>

    <table class="hero-tbl"><tr>{cards}</tr></table>

    <div style="text-align:center; margin-top:10px;">
      <span class="pill" style="background:#F3EFE7; margin:0 5px;">अवर्गीयव्यञ्जनानि (४)</span>
      <span class="pill mridu-bg" style="margin:0 5px;">सर्वे मृदु (सघोषाः)</span>
      <span class="pill alpaprana-bg" style="margin:0 5px;">सर्वे अल्पप्राणाः</span>
      <span class="pill anunasika-bg" style="margin:0 5px;">य्, व्, ल् — द्विधा (य्‌ँ, व्‌ँ, ल्‌ँ) • र् अननुनासिकः एव</span>
    </div>
    """
    return page_shell(
        "०७", "अन्तःस्थव्यञ्जनानि", "अर्धस्वराः — ४ वर्णाः",
        body,
        "य्, र्, ल्, व् — यण् प्रत्याहारः • यवला द्विधा (अनुनासिकाः: य्‌ँ, व्‌ँ, ल्‌ँ)", "सर्वे मृदु + अल्पप्राणाः"
    )


# ---------------------------------------------------------------------------
# 8. ऊष्मव्यञ्जनानि (Ushma Vyanjan)
# ---------------------------------------------------------------------------
def build_08_ushma() -> str:
    items = [
        ("श्", "तालव्यः", "कर्कश (अघोषः)", "karkasha-bg", "#9F1C14", "४५"),
        ("ष्", "मूर्धन्यः", "कर्कश (अघोषः)", "karkasha-bg", "#9F1C14", "४६"),
        ("स्", "दन्त्यः", "कर्कश (अघोषः)", "karkasha-bg", "#9F1C14", "४७"),
        ("ह्", "कण्ठ्यः", "मृदु (सघोषः)", "mridu-bg", "#0E5C4E", "४८"),
    ]
    cards = "".join(
        f"""
        <td class="hero-td {cls}">
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#776F64; margin-bottom:6px;">क्रमः {num}</div>
          <div class="hero-char" style="color:{col};">{ch}</div>
          <div class="hero-sthana">{sthana}</div>
          <span class="pill {cls}" style="background:#FFFFFF !important;">{tag}</span>
        </td>
        """
        for ch, sthana, tag, cls, col, num in items
    )

    body = f"""
    <div class="loc-strip">
      <span class="loc-label">वर्णमालायां स्थानम्:</span>
      अन्तःस्थेभ्यः (<strong>व्</strong>) अनन्तरम्, <strong>वर्णमालायाः अन्ते</strong> — अवर्गीय-अन्तिमपङ्क्तिः (क्रमः ४५–४८)
    </div>

    <div class="banner">
      <table class="banner-tbl"><tr>
        <td style="font-family:'Shobhika',serif; font-size:26px; font-weight:700; color:#9A410E;">शलो ऊष्माणः।</td>
        <td style="text-align:right; font-family:'Kohinoor Devanagari',sans-serif; font-size:16px; color:#5D564C;">उच्चारणे वायुघर्षणेन ऊष्मा जायते</td>
      </tr></table>
    </div>

    <table class="hero-tbl"><tr>{cards}</tr></table>

    <div style="text-align:center; margin-top:10px;">
      <span class="pill" style="background:#F3EFE7; margin:0 5px;">विभागः — अवर्गीयव्यञ्जनानि (४)</span>
      <span class="pill mahaprana-bg" style="margin:0 5px;">प्राणः — सर्वे महाप्राणाः</span>
      <span class="pill karkasha-bg" style="margin:0 5px;">श्, ष्, स् — कर्कश</span>
      <span class="pill mridu-bg" style="margin:0 5px;">ह् — मृदु</span>
    </div>
    """
    return page_shell(
        "०८", "ऊष्मव्यञ्जनानि", "ऊष्मवायुयुक्तानि — ४ वर्णाः",
        body,
        "श्, ष्, स्, ह् — शल् प्रत्याहारः", "सर्वे महाप्राणाः"
    )


# ---------------------------------------------------------------------------
# 9. अल्पप्राणव्यञ्जनानि (Alpaprana)
# ---------------------------------------------------------------------------
def build_09_alpaprana() -> str:
    rows = []
    for name, _, _, letters in VARGAS:
        tds = []
        for idx, ch in enumerate(letters):
            cls = "alpaprana-bg" if idx in (0, 2, 4) else "dimmed-bg"
            tds.append(f'<td class="{cls}">{ch}</td>')
        rows.append(f'<tr><th class="row-head">{name}</th>{"".join(tds)}</tr>')
    rows_html = "\n".join(rows)

    ant_html = "".join(f'<span class="mini-tile alpaprana-bg">{ch}</span>' for ch in ANTASTHA)
    ush_html = "".join(f'<span class="mini-tile dimmed-bg">{ch}</span>' for ch in USHMA)

    body = f"""
    <div class="loc-strip" style="border-left-color:#1D4ED8; background:#F4F8FE; border-color:#C7D9F6;">
      <span class="loc-label" style="color:#1B428A;">वर्णमालायां स्थानम् (१९):</span>
      प्रत्येकवर्गस्य <strong>विषमस्तम्भाः १, ३, ५</strong> (१५ वर्णाः) &nbsp;+&nbsp; <strong>अन्तःस्थपङ्क्तिः य्, र्, ल्, व्</strong> (४ वर्णाः)
    </div>

    <table class="matrix">
      <colgroup>
        <col style="width:120px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head">वर्गः</th>
          <th style="color:#1B428A;">१ (अल्पप्राणः)</th>
          <th style="color:#B0A99E;">२</th>
          <th style="color:#1B428A;">३ (अल्पप्राणः)</th>
          <th style="color:#B0A99E;">४</th>
          <th style="color:#1B428A;">५ (अल्पप्राणः)</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <table class="avargiya-tbl" style="margin-top:10px;">
      <tr>
        <td class="avargiya-cell" style="border-color:#9EBDF0;">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="color:#1B428A;">अन्तःस्थाः (४ अल्पप्राणाः)<br><span style="font-weight:400; font-size:13px; color:#5A78A8;">स्थानम् ४१–४४</span></td>
            <td class="av-tiles-cell">{ant_html}</td>
          </tr></table>
        </td>
        <td class="avargiya-cell">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="color:#A69E93;">ऊष्माणः (महाप्राणाः)<br><span style="font-weight:400; font-size:13px; color:#B8B1A7;">स्थानम् ४५–४८</span></td>
            <td class="av-tiles-cell">{ush_html}</td>
          </tr></table>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "०९", "अल्पप्राणव्यञ्जनानि", "अल्पवायुना उच्चारितानि — १९ वर्णाः",
        body,
        "वर्गाणां प्रथम-तृतीय-पञ्चमाः यणश्च अल्पप्राणाः", "१५ + ४ = १९ अल्पप्राणाः"
    )


# ---------------------------------------------------------------------------
# 10. महाप्राणव्यञ्जनानि (Mahaprana)
# ---------------------------------------------------------------------------
def build_10_mahaprana() -> str:
    rows = []
    for name, _, _, letters in VARGAS:
        tds = []
        for idx, ch in enumerate(letters):
            cls = "mahaprana-bg" if idx in (1, 3) else "dimmed-bg"
            tds.append(f'<td class="{cls}">{ch}</td>')
        rows.append(f'<tr><th class="row-head">{name}</th>{"".join(tds)}</tr>')
    rows_html = "\n".join(rows)

    ant_html = "".join(f'<span class="mini-tile dimmed-bg">{ch}</span>' for ch in ANTASTHA)
    ush_html = "".join(f'<span class="mini-tile mahaprana-bg">{ch}</span>' for ch in USHMA)

    body = f"""
    <div class="loc-strip" style="border-left-color:#C25914; background:#FFF9F2; border-color:#F0CFA9;">
      <span class="loc-label" style="color:#9A410E;">वर्णमालायां स्थानम् (१४):</span>
      प्रत्येकवर्गस्य <strong>समस्तम्भौ २, ४</strong> (१० वर्णाः) &nbsp;+&nbsp; <strong>ऊष्मपङ्क्तिः श्, ष्, स्, ह्</strong> (४ वर्णाः)
    </div>

    <table class="matrix">
      <colgroup>
        <col style="width:120px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head">वर्गः</th>
          <th style="color:#B0A99E;">१</th>
          <th style="color:#9A410E;">२ (महाप्राणः)</th>
          <th style="color:#B0A99E;">३</th>
          <th style="color:#9A410E;">४ (महाप्राणः)</th>
          <th style="color:#B0A99E;">५</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <table class="avargiya-tbl" style="margin-top:10px;">
      <tr>
        <td class="avargiya-cell">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="color:#A69E93;">अन्तःस्थाः (अल्पप्राणाः)<br><span style="font-weight:400; font-size:13px; color:#B8B1A7;">स्थानम् ४१–४४</span></td>
            <td class="av-tiles-cell">{ant_html}</td>
          </tr></table>
        </td>
        <td class="avargiya-cell" style="border-color:#E5AF79;">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="color:#9A410E;">ऊष्माणः (४ महाप्राणाः)<br><span style="font-weight:400; font-size:13px; color:#A87042;">स्थानम् ४५–४८</span></td>
            <td class="av-tiles-cell">{ush_html}</td>
          </tr></table>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "१०", "महाप्राणव्यञ्जनानि", "अधिकवायुना उच्चारितानि — १४ वर्णाः",
        body,
        "वर्गाणां द्वितीय-चतुर्थाः शलश्च महाप्राणाः", "१० + ४ = १४ महाप्राणाः"
    )


# ---------------------------------------------------------------------------
# 11. अनुनासिक-अननुनासिक व्यञ्जनानि (Anunasika / Ananunasika Vyanjanas)
# ---------------------------------------------------------------------------
def build_11_anunasika() -> str:
    rows = []
    for name, _, short_sthana, letters in VARGAS:
        tds = []
        for idx, ch in enumerate(letters):
            if idx == 4:
                tds.append(
                    f'<td class="anunasika-bg" style="height:48px; font-size:30px; border-width:2px;">'
                    f'{ch}<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:10px; font-weight:500; color:#6A4B9C; margin-top:-5px;">{short_sthana} + नासिका</div>'
                    f'</td>'
                )
            else:
                tds.append(f'<td class="ananunasika-bg" style="height:48px; font-size:30px;">{ch}</td>')
        rows.append(f'<tr><th class="row-head">{name}</th>{"".join(tds)}</tr>')
    rows_html = "\n".join(rows)

    ant_html = "".join(
        f'<span class="mini-tile {"anunasika-bg" if ch != "र्" else "ananunasika-bg"}" style="height:44px; line-height:44px; font-size:28px;{" border-style:dashed;" if ch != "र्" else ""}">{ch}</span>'
        for ch in ANTASTHA
    )
    ush_html = "".join(
        f'<span class="mini-tile ananunasika-bg" style="height:44px; line-height:44px; font-size:28px;">{ch}</span>'
        for ch in USHMA
    )

    body = f"""
    <table style="width:calc(100% + 20px); border-collapse:separate; border-spacing:10px 0; margin:0 -10px 8px -10px;">
      <tr>
        <td class="anunasika-bg" style="border:1.5px solid; border-radius:10px; padding:6px 14px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px;">
          <span class="swatch" style="background:#6B46A6;"></span>
          <strong>नित्य-अनुनासिकाः (पञ्चमाः) — ५</strong> &nbsp;•&nbsp; प्रत्येकवर्गस्य ५-स्तम्भः (मुखम् + नासिका)
        </td>
        <td class="ananunasika-bg" style="border:1.5px solid; border-radius:10px; padding:6px 14px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px;">
          <span class="swatch" style="background:#64748B;"></span>
          <strong>अननुनासिकाः — २८</strong> &nbsp;•&nbsp; स्तम्भाः १–४ (२०) + अवर्गीयाः (८; तेषु य्, व्, ल् द्विधा)
        </td>
      </tr>
    </table>

    <table class="matrix" style="border-spacing:9px 5px;">
      <colgroup>
        <col style="width:120px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head">वर्गः</th>
          <th style="color:#4B5A6B;">१ (अननुनासिकः)</th>
          <th style="color:#4B5A6B;">२ (अननुनासिकः)</th>
          <th style="color:#4B5A6B;">३ (अननुनासिकः)</th>
          <th style="color:#4B5A6B;">४ (अननुनासिकः)</th>
          <th style="color:#513182;">५ (नित्य-अनुनासिकः)</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <table class="avargiya-tbl" style="margin-top:6px;">
      <tr>
        <td class="avargiya-cell" style="padding:7px 14px;">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="font-size:15px; color:#513182;">अन्तःस्थाः (य्, व्, ल् द्विधा)<br><span style="font-weight:400; font-size:12px; color:#776F64;">र् अननुनासिकः एव • स्थानम् ४१–४४</span></td>
            <td class="av-tiles-cell">{ant_html}</td>
          </tr></table>
        </td>
        <td class="avargiya-cell" style="padding:7px 14px;">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="font-size:15px; color:#3E4C5B;">ऊष्माणः (४ अननुनासिकाः)<br><span style="font-weight:400; font-size:12px; color:#776F64;">स्थानम् ४५–४८</span></td>
            <td class="av-tiles-cell">{ush_html}</td>
          </tr></table>
        </td>
      </tr>
    </table>

    <div class="anunasika-bg" style="border:1.5px solid #9A7AC7; border-left:5px solid #6B46A6; border-radius:10px; padding:8px 16px; margin-top:8px;">
      <table style="width:100%; border-collapse:collapse;">
        <tr>
          <td style="vertical-align:middle; width:260px;">
            <span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; font-weight:700; color:#513182;">विशेष-अनुनासिक-अन्तःस्थाः (३):</span><br>
            <span style="font-family:'Shobhika',serif; font-size:30px; font-weight:700; color:#513182; line-height:1.3;">य्‌ँ &nbsp;&nbsp; व्‌ँ &nbsp;&nbsp; ल्‌ँ</span>
          </td>
          <td style="vertical-align:middle; font-family:'Kohinoor Devanagari',sans-serif; font-size:13.5px; color:#3E2A63; line-height:1.45; border-left:1px solid #D3C2EB; padding-left:14px;">
            <div><strong>य्‌ँ ≠ यं (य् + अ + ं)</strong> — एतानि <strong>स्वररहितानि सानुनासिक-व्यञ्जनानि</strong> (न तु स्वरान्त-अनुस्वारः) • <strong>र्</strong> अननुनासिकः एव।</div>
            <div style="font-family:'Shobhika',serif; font-size:18px; color:#2E1F4A; margin-top:2px;">
              सन्धि-उदाहरणानि: &nbsp;संयोगः → <strong>सय्ँयोगः</strong> &nbsp;|&nbsp; संवत्सरः → <strong>सव्ँवत्सरः</strong> &nbsp;|&nbsp; विद्वान् + लिखति → <strong>विद्वाल्ँलिखति</strong>
            </div>
          </td>
        </tr>
      </table>
    </div>
    """
    return page_shell(
        "११", "अनुनासिक-अननुनासिक व्यञ्जनानि", "मुखनासिकावचनो ऽनुनासिकः (५ पञ्चमाः + ३ य्‌ँ, व्‌ँ, ल्‌ँ)",
        body,
        "पञ्चमाः (ङ्, ञ्, ण्, न्, म्) नित्य-अनुनासिकाः • यवलाः (य्, व्, ल्) द्विधा (य्‌ँ, व्‌ँ, ल्‌ँ)", "अनुस्वारस्य ययि परसवर्णः • तोर्लि"
    )


# ---------------------------------------------------------------------------
# 12. स्वरभेदाः — त्रिस्तरीयविभागः (Hrasva/Dirgha/Pluta -> Udatta/Anudatta/Svarita -> Anunasika/Ananunasika)
# ---------------------------------------------------------------------------
def build_12_swar_levels() -> str:
    body = """
    <div style="margin-bottom:10px;">
      <div class="sec-title">प्रथमस्तरः — मात्राभेदः (कालकृतः — ३) <span class="sec-sub">• ऊकालो ऽज्झ्रस्वदीर्घप्लुतः।</span></div>
      <table class="three-tbl">
        <tr>
          <td class="summary-td" style="border-top:4px solid #C67D3B; padding:11px 16px;">
            <div class="summary-title" style="font-size:23px;">१. ह्रस्वः <span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#8C4A22; font-weight:600;">(१ मात्रा)</span></div>
            <div class="summary-desc" style="margin-bottom:4px;">एकमात्रिकः (लघु-उच्चारणकालः)</div>
            <div class="summary-ex" style="font-size:24px; color:#1D1B18;">अ, इ, उ, ऋ, ऌ <span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#776F64;">(५)</span></div>
          </td>
          <td class="summary-td" style="border-top:4px solid #B45309; padding:11px 16px;">
            <div class="summary-title" style="font-size:23px;">२. दीर्घः <span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#9A410E; font-weight:600;">(२ मात्रे)</span></div>
            <div class="summary-desc" style="margin-bottom:4px;">द्विमात्रिकः (द्विगुणितः कालः)</div>
            <div class="summary-ex" style="font-size:24px; color:#1D1B18;">आ, ई, ऊ, ॠ, ए, ऐ, ओ, औ <span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#776F64;">(८)</span></div>
          </td>
          <td class="summary-td" style="border-top:4px solid #8C3B14; padding:11px 16px;">
            <div class="summary-title" style="font-size:23px;">३. प्लुतः <span style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#7D3010; font-weight:600;">(३ मात्राः)</span></div>
            <div class="summary-desc" style="margin-bottom:4px;">त्रिमात्रिकः (दीर्घतरः कालः • ३-चिह्नम्)</div>
            <div class="summary-ex" style="font-size:24px; color:#1D1B18;">अ३, आ३, इ३, ओ३म्</div>
          </td>
        </tr>
      </table>
    </div>

    <div style="margin-bottom:10px;">
      <div class="sec-title">द्वितीयस्तरः — स्वरभेदः (उच्चारणस्वरः — ३ × ३ = ९) <span class="sec-sub">• प्रत्येकं ह्रस्व-दीर्घ-प्लुतानां त्रिधा विभागः</span></div>
      <table class="three-tbl">
        <tr>
          <td class="summary-td" style="background:#FFFBF5; border-color:#E4C89E; border-top:4px solid #C25914; padding:11px 16px;">
            <table class="swar-tbl"><tr>
              <td>
                <div class="summary-title" style="font-size:23px; color:#9A410E;">१. उदात्तः</div>
                <div class="summary-count" style="color:#9A410E;">उच्चैरुदात्तः • उच्चस्वरः</div>
                <div class="summary-desc" style="margin:0;">चिह्नरहितः (उपरिभागात्)</div>
              </td>
              <td style="text-align:right; font-family:'Shobhika',serif; font-size:30px; font-weight:700; color:#9A410E; white-space:nowrap;">
                अ &nbsp;आ &nbsp;अ३
              </td>
            </tr></table>
          </td>
          <td class="summary-td" style="background:#F4F8FE; border-color:#BFD5F5; border-top:4px solid #1D4ED8; padding:11px 16px;">
            <table class="swar-tbl"><tr>
              <td>
                <div class="summary-title" style="font-size:23px; color:#1B428A;">२. अनुदात्तः</div>
                <div class="summary-count" style="color:#1B428A;">नीचैरनुदात्तः • नीचस्वरः</div>
                <div class="summary-desc" style="margin:0;">अधोरेखा (अधोभागात्)</div>
              </td>
              <td style="text-align:right; font-family:'Shobhika',serif; font-size:30px; font-weight:700; color:#1B428A; white-space:nowrap;">
                अ॒ &nbsp;आ॒ &nbsp;अ॒३
              </td>
            </tr></table>
          </td>
          <td class="summary-td" style="background:#F2FBF7; border-color:#A8DAC4; border-top:4px solid #0E745E; padding:11px 16px;">
            <table class="swar-tbl"><tr>
              <td>
                <div class="summary-title" style="font-size:23px; color:#0E5C4E;">३. स्वरितः</div>
                <div class="summary-count" style="color:#0E5C4E;">समाहारः स्वरितः • मध्यमः</div>
                <div class="summary-desc" style="margin:0;">ऊर्ध्वरेखा (उभयमेलः)</div>
              </td>
              <td style="text-align:right; font-family:'Shobhika',serif; font-size:30px; font-weight:700; color:#0E5C4E; white-space:nowrap;">
                अ॑ &nbsp;आ॑ &nbsp;अ॑३
              </td>
            </tr></table>
          </td>
        </tr>
      </table>
    </div>

    <div style="margin-bottom:12px;">
      <div class="sec-title">तृतीयस्तरः — नासिकाभेदः (९ × २ = १८) <span class="sec-sub">• प्रत्येकं नवविधस्वराणां द्विधा विभागः</span></div>
      <table class="avargiya-tbl" style="margin-top:0;">
        <tr>
          <td class="avargiya-cell anunasika-bg" style="border-top:4px solid #6B46A6; padding:11px 18px;">
            <table class="swar-tbl"><tr>
              <td>
                <div class="summary-title" style="font-size:23px; color:#513182;">१. अनुनासिकः (९)</div>
                <div class="summary-desc" style="color:#5B4185; margin:0;">मुखनासिकावचनो ऽनुनासिकः • चन्द्रबिन्दुः (ँ)</div>
              </td>
              <td style="text-align:right; font-family:'Shobhika',serif; font-size:29px; font-weight:700; color:#513182; white-space:nowrap;">
                अँ &nbsp;अँ॒ &nbsp;अँ॑ &nbsp;|&nbsp; आँ &nbsp;अँ३
              </td>
            </tr></table>
          </td>
          <td class="avargiya-cell ananunasika-bg" style="border-top:4px solid #64748B; padding:11px 18px;">
            <table class="swar-tbl"><tr>
              <td>
                <div class="summary-title" style="font-size:23px; color:#2F3B47;">२. अननुनासिकः (९)</div>
                <div class="summary-desc" style="color:#516070; margin:0;">निरनुनासिकः • केवलमुखोच्चारितः (चिह्नरहितः)</div>
              </td>
              <td style="text-align:right; font-family:'Shobhika',serif; font-size:29px; font-weight:700; color:#2F3B47; white-space:nowrap;">
                अ &nbsp;अ॒ &nbsp;अ॑ &nbsp;|&nbsp; आ &nbsp;अ३
              </td>
            </tr></table>
          </td>
        </tr>
      </table>
    </div>

    <div class="loc-strip" style="margin-bottom:0; padding:9px 16px; line-height:1.45;">
      <div>
        <span class="loc-label">स्वरभेद-सङ्ख्या (३ × ३ × २ = १८):</span>
        <strong>अ, इ, उ, ऋ</strong> — १८ भेदाः &nbsp;|&nbsp;
        <strong>ऌ</strong> — १२ भेदाः <span style="color:#6E665C;">(दीर्घाभावात्)</span> &nbsp;|&nbsp;
        <strong>ए, ऐ, ओ, औ</strong> — १२ भेदाः <span style="color:#6E665C;">(ह्रस्वाभावात्)</span>
      </div>
      <div style="margin-top:3px; color:#5A4B3C; font-size:15px;">
        <span class="loc-label">सापेक्षविभागः —</span>
        मात्रा (१ : २ : ३) तथा स्वरः (उदात्त-अनुदात्त-स्वरिताः) <strong>वक्तुः स्वाभाविक-आधारसापेक्षाः</strong> सन्ति, न तु स्थिरमापनानि।
      </div>
    </div>
    """
    return page_shell(
        "१२", "स्वरभेदाः — त्रिस्तरीयविभागः", "सापेक्षः विभागः • मात्रा (३) × स्वरः (३) × नासिका (२) = १८",
        body,
        "ह्रस्व-दीर्घ-प्लुताः → उदात्त-अनुदात्त-स्वरिताः → अनुनासिक-अननुनासिकौ", "वक्तृ-आधारसापेक्षः विभागः"
    )


# ---------------------------------------------------------------------------
# 13. अष्टादश-स्वरभेद-तालिका (All 18 Forms of 'अ' in a 3x6 Matrix)
# ---------------------------------------------------------------------------
def build_13_eighteen_swars() -> str:
    grid_rows = [
        ("ह्रस्वः", "१ मात्रा", ["अ", "अँ", "अ॒", "अँ॒", "अ॑", "अँ॑"]),
        ("दीर्घः", "२ मात्रे", ["आ", "आँ", "आ॒", "आँ॒", "आ॑", "आँ॑"]),
        ("प्लुतः", "३ मात्राः", ["अ३", "अँ३", "अ॒३", "अँ॒३", "अ॑३", "अँ॑३"]),
    ]
    rows_html = []
    for rname, rsub, forms in grid_rows:
        tds = []
        for idx, ch in enumerate(forms):
            cls = "anunasika-bg" if idx % 2 == 1 else "ananunasika-bg"
            tds.append(f'<td class="tall {cls}" style="height:76px; font-size:38px;">{ch}</td>')
        rows_html.append(
            f'<tr><th class="row-head">{rname}<br><span style="font-weight:400; font-size:13px; color:#7A4726;">({rsub})</span></th>{"".join(tds)}</tr>'
        )
    rows_str = "\n".join(rows_html)

    body = f"""
    <div class="loc-strip" style="margin-bottom:12px;">
      <span class="loc-label">अष्टादश भेदाः (अ-उदाहरणम्):</span>
      मात्राः ३ (ह्रस्व, दीर्घ, प्लुत) &nbsp;×&nbsp; स्वराः ३ (उदात्त, अनुदात्त, स्वरित) &nbsp;×&nbsp; नासिका २ (अननुनासिक, अनुनासिक) = <strong>१८ रूपाणि</strong>
    </div>

    <table class="matrix" style="border-spacing:9px 9px;">
      <colgroup>
        <col style="width:128px;"><col><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="row-head" rowspan="2" style="vertical-align:bottom; padding-bottom:6px;">मात्राभेदः</th>
          <th colspan="2" style="background:#FFF4E6; border:1.5px solid #E5B98A; border-radius:8px; padding:6px 4px; color:#9A410E; font-size:16px;">उदात्तः (उच्चः • चिह्नरहितः)</th>
          <th colspan="2" style="background:#EFF6FF; border:1.5px solid #9EBDF0; border-radius:8px; padding:6px 4px; color:#1B428A; font-size:16px;">अनुदात्तः (नीचः • अधोरेखा)</th>
          <th colspan="2" style="background:#ECFDF5; border:1.5px solid #86CEB0; border-radius:8px; padding:6px 4px; color:#0E5C4E; font-size:16px;">स्वरितः (मध्यमः • ऊर्ध्वरेखा)</th>
        </tr>
        <tr>
          <th style="color:#3E4C5B; padding-top:4px;">अननुनासिकः</th>
          <th style="color:#513182; padding-top:4px;">अनुनासिकः (ँ)</th>
          <th style="color:#3E4C5B; padding-top:4px;">अननुनासिकः</th>
          <th style="color:#513182; padding-top:4px;">अनुनासिकः (ँ)</th>
          <th style="color:#3E4C5B; padding-top:4px;">अननुनासिकः</th>
          <th style="color:#513182; padding-top:4px;">अनुनासिकः (ँ)</th>
        </tr>
      </thead>
      <tbody>
        {rows_str}
      </tbody>
    </table>

    <table class="three-tbl" style="margin-top:14px;">
      <tr>
        <td class="summary-td" style="padding:10px 16px; border-left:4px solid #8C4A22;">
          <div style="font-family:'Shobhika',serif; font-size:21px; font-weight:700; color:#1D1B18;">अ, इ, उ, ऋ — १८ भेदाः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6B645A;">ह्रस्व + दीर्घ + प्लुत (३ × ३ × २)</div>
        </td>
        <td class="summary-td" style="padding:10px 16px; border-left:4px solid #1D4ED8;">
          <div style="font-family:'Shobhika',serif; font-size:21px; font-weight:700; color:#1D1B18;">ऌ — १२ भेदाः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6B645A;">ह्रस्व + प्लुत मात्रम् (दीर्घाभावात्)</div>
        </td>
        <td class="summary-td" style="padding:10px 16px; border-left:4px solid #0E745E;">
          <div style="font-family:'Shobhika',serif; font-size:21px; font-weight:700; color:#1D1B18;">ए, ऐ, ओ, औ — १२ भेदाः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6B645A;">दीर्घ + प्लुत मात्रम् (ह्रस्वाभावात्)</div>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "१३", "अष्टादश-स्वरभेद-तालिका", "अकारस्य १८ रूपाणि (३ × ३ × २ = १८)",
        body,
        "मात्रा (१ : २ : ३) तथा स्वरः — वक्तुः स्वाभाविक-आधारसापेक्षाः (सापेक्षविभागः)", "पाणिनीय-स्वरभेद-तालिका"
    )


# ---------------------------------------------------------------------------
# 14. स्वरभेद-लेखनचिह्नानि (Written Symbols for Every Swar Classification)
# ---------------------------------------------------------------------------
def build_14_swar_symbols() -> str:
    rows = [
        (
            "१. मात्राभेदः",
            "ह्रस्वः (१ मात्रा)",
            "अ",
            "मूलस्वरः / ह्रस्वमात्रा (ि, ु, ृ, ॢ)",
            "अ , इ , उ , कि , कु",
            "background:#FFFDF9; border-color:#DFD3BE; color:#8C4A22;",
        ),
        (
            "",
            "दीर्घः (२ मात्रे)",
            "आ",
            "दीर्घस्वरः / दीर्घमात्रा (ा, ी, ू, े, ो)",
            "आ , ई , ऊ , का , की",
            "background:#FFFBF3; border-color:#E0C69D; color:#9A410E;",
        ),
        (
            "",
            "प्लुतः (३ मात्राः)",
            "३",
            "स्वरात् परं त्रिसङ्ख्याचिह्नम् (दक्षिणे)",
            "अ३ , आ३ , इ३ , ओ३म्",
            "background:#FEF5EB; border-color:#DF934D; color:#9A410E;",
        ),
        (
            "२. स्वरभेदः",
            "उदात्तः (उच्चः)",
            "—",
            "चिह्नरहितः (न किमपि चिह्नम्)",
            "अ , आ , इ , अ३",
            "background:#FFFBF5; border-color:#E4C89E; color:#9A410E;",
        ),
        (
            "",
            "अनुदात्तः (नीचः)",
            "अ॒",
            "अधोरेखा (वर्णस्य अधः क्षैतिजरेखा)",
            "अ॒ , आ॒ , इ॒ , अ॒३",
            "background:#EFF6FF; border-color:#6E9BE8; color:#1B428A;",
        ),
        (
            "",
            "स्वरितः (मध्यमः)",
            "अ॑",
            "ऊर्ध्वरेखा (वर्णस्य उपरि लम्बरेखा)",
            "अ॑ , आ॑ , इ॑ , अ॑३",
            "background:#ECFDF5; border-color:#61B894; color:#0E5C4E;",
        ),
        (
            "३. नासिका",
            "अननुनासिकः",
            "—",
            "चिह्नरहितः (केवलमुखोच्चारितः)",
            "अ , आ , अ॒ , अ॑",
            "background:#F6F8FA; border-color:#C4CED8; color:#2F3B47;",
        ),
        (
            "",
            "अनुनासिकः",
            "अँ",
            "चन्द्रबिन्दुः (वर्णस्य उपरि अर्धचन्द्रः + बिन्दुः)",
            "अँ , आँ , अँ॒ , अँ॑ , अँ३",
            "background:#F5F0FC; border-color:#9A7AC7; color:#513182;",
        ),
    ]

    tr_list = []
    for grp, name, sym, rule, ex, sym_style in rows:
        grp_cell = (
            f'<td style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:15px; font-weight:700; color:#6E3B1B; padding:6px 8px; vertical-align:middle; border-bottom:1px solid #ECE7DC;">{grp}</td>'
        )
        tr_list.append(f"""
        <tr>
          {grp_cell}
          <td style="font-family:'Shobhika',serif; font-size:21px; font-weight:700; color:#1D1B18; padding:5px 8px; vertical-align:middle; border-bottom:1px solid #ECE7DC; white-space:nowrap;">{name}</td>
          <td style="text-align:center; padding:4px 6px; vertical-align:middle; border-bottom:1px solid #ECE7DC;">
            <span style="display:inline-block; min-width:88px; padding:2px 12px; border:1.5px solid; border-radius:8px; font-family:'Shobhika',serif; font-size:30px; font-weight:700; line-height:1.25; {sym_style}">{sym}</span>
          </td>
          <td style="font-family:'Kohinoor Devanagari',sans-serif; font-size:15px; color:#453F37; padding:5px 10px; vertical-align:middle; border-bottom:1px solid #ECE7DC;">{rule}</td>
          <td style="font-family:'Shobhika',serif; font-size:25px; font-weight:700; color:#1D1B18; padding:5px 10px; vertical-align:middle; border-bottom:1px solid #ECE7DC; white-space:nowrap;">{ex}</td>
        </tr>
        """)
    rows_html = "\n".join(tr_list)

    body = f"""
    <table style="width:100%; border-collapse:collapse; background:#FFFFFF; border:1.5px solid #E2DBD0; border-radius:12px; overflow:hidden; margin-bottom:12px;">
      <thead>
        <tr style="background:#F5F1E8; border-bottom:1.5px solid #DED7C9;">
          <th style="width:118px; text-align:left; padding:8px 8px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6E3B1B;">स्तरः</th>
          <th style="width:168px; text-align:left; padding:8px 8px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#4B443B;">भेदः</th>
          <th style="width:130px; text-align:center; padding:8px 6px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#4B443B;">लेखनचिह्नम्</th>
          <th style="text-align:left; padding:8px 10px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#4B443B;">लेखनविधिः (चिह्नस्थानम्)</th>
          <th style="width:245px; text-align:left; padding:8px 10px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#4B443B;">उदाहरणानि</th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <div class="loc-strip" style="margin-bottom:0; padding:10px 18px;">
      <table class="swar-tbl"><tr>
        <td style="font-family:'Kohinoor Devanagari',sans-serif; font-size:15px; color:#38332C;">
          <span class="loc-label">संयुक्तलेखनम् (सर्वाणि चिह्नानि एकत्र):</span>
          उपरि = <strong>ँ</strong> (अनुनासिकः) + <strong>◌॑</strong> (स्वरितः) &nbsp;|&nbsp;
          अधः = <strong>◌॒</strong> (अनुदात्तः) &nbsp;|&nbsp;
          दक्षिणे = <strong>३</strong> (प्लुतः)
        </td>
        <td style="text-align:right; font-family:'Shobhika',serif; font-size:32px; font-weight:700; color:#513182; white-space:nowrap;">
          अँ॒३ &nbsp;&nbsp; अँ॑३
        </td>
      </tr></table>
    </div>
    """
    return page_shell(
        "१४", "स्वरभेद-लेखनचिह्नानि", "ह्रस्व-दीर्घ-प्लुत • उदात्त-अनुदात्त-स्वरित • अनुनासिक-चिह्नानि",
        body,
        "उदात्तः तथा अननुनासिकः — चिह्नरहितौ • अनुदात्तः = अधोरेखा • स्वरितः = ऊर्ध्वरेखा • प्लुतः = ३ • अनुनासिकः = ँ",
        "देवनागरी-लेखनविधिः"
    )


# ---------------------------------------------------------------------------
# 15. अकारस्य अष्टादशभेद-वृक्षः (Tree Diagram of 'अ' with 18 Final Leaf Nodes)
# ---------------------------------------------------------------------------
def build_15_swar_tree() -> str:
    # Exact horizontal geometry inside 1088px canvas
    leaf_w = 51
    g_pair = 4
    g_pitch = 10
    g_group = 24
    pair_w = leaf_w * 2 + g_pair           # 106
    group_w = pair_w * 3 + g_pitch * 2     # 338
    total_w = group_w * 3 + g_group * 2    # 1062
    x0 = (1088 - total_w) / 2              # 13.0

    # Vertical coordinates inside 585px tree stage
    y_root_top, y_root_h = 8, 66           # bottom 74
    y_l1_top, y_l1_h = 126, 62             # bottom 188
    y_l2_top, y_l2_h = 244, 52             # bottom 296
    y_leaf_top, y_leaf_h = 374, 114        # bottom 488

    matras = [
        ("ह्रस्वः", "१ मात्रा", "#C67D3B", "#FFFDF9", [
            ("उदात्तः", "अ", "अँ"),
            ("अनुदात्तः", "अ॒", "अँ॒"),
            ("स्वरितः", "अ॑", "अँ॑"),
        ]),
        ("दीर्घः", "२ मात्रे", "#B45309", "#FFFBF3", [
            ("उदात्तः", "आ", "आँ"),
            ("अनुदात्तः", "आ॒", "आँ॒"),
            ("स्वरितः", "आ॑", "आँ॑"),
        ]),
        ("प्लुतः", "३ मात्राः", "#8C3B14", "#FEF6EC", [
            ("उदात्तः", "अ३", "अँ३"),
            ("अनुदात्तः", "अ॒३", "अँ॒३"),
            ("स्वरितः", "अ॑३", "अँ॑३"),
        ]),
    ]

    pitch_styles = [
        ("#C25914", "#FFF8EE", "#9A410E"),   # उदात्तः
        ("#1D4ED8", "#EFF6FF", "#1B428A"),   # अनुदात्तः
        ("#0E745E", "#ECFDF5", "#0E5C4E"),   # स्वरितः
    ]

    dev_nums = ["१", "२", "३", "४", "५", "६", "७", "८", "९",
                "१०", "११", "१२", "१३", "१४", "१५", "१६", "१७", "१८"]

    svg_paths = []
    node_divs = []

    def bezier(x1, y1, x2, y2, stroke="#C5BDB0", sw=1.8):
        ym = (y1 + y2) / 2
        return f'<path d="M {x1:.1f} {y1:.1f} C {x1:.1f} {ym:.1f}, {x2:.1f} {ym:.1f}, {x2:.1f} {y2:.1f}" fill="none" stroke="{stroke}" stroke-width="{sw}"/>'

    root_cx = 1088 / 2
    root_w = 136
    node_divs.append(
        f'<div style="position:absolute; left:{root_cx - root_w/2:.1f}px; top:{y_root_top}px; width:{root_w}px; height:{y_root_h}px; '
        f'background:#FFFDF9; border:2.5px solid #8C4A22; border-radius:12px; text-align:center; padding-top:4px;">'
        f'<div style="font-family:\'Shobhika\',serif; font-size:38px; font-weight:700; color:#8C4A22; line-height:1.05;">अ</div>'
        f'<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:12px; font-weight:600; color:#6E5845;">१ स्वरः → १८ रूपाणि</div>'
        f'</div>'
    )

    leaf_idx = 0
    for gi, (m_name, m_sub, m_col, m_bg, pitches) in enumerate(matras):
        gx = x0 + gi * (group_w + g_group)
        gcx = gx + group_w / 2
        l1_w = 180

        svg_paths.append(bezier(root_cx, y_root_top + y_root_h, gcx, y_l1_top, m_col, 2.2))

        node_divs.append(
            f'<div style="position:absolute; left:{gcx - l1_w/2:.1f}px; top:{y_l1_top}px; width:{l1_w}px; height:{y_l1_h}px; '
            f'background:{m_bg}; border:2px solid {m_col}; border-radius:10px; text-align:center; padding-top:5px;">'
            f'<div style="font-family:\'Shobhika\',serif; font-size:23px; font-weight:700; color:#1D1B18; line-height:1.15;">{m_name}</div>'
            f'<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:13px; color:{m_col}; font-weight:600; margin-top:4px;">{m_sub} • ६ रूपाणि</div>'
            f'</div>'
        )

        for pi, (p_name, form_an, form_nu) in enumerate(pitches):
            px = gx + pi * (pair_w + g_pitch)
            pcx = px + pair_w / 2
            l2_w = 98
            p_border, p_bg, p_txt = pitch_styles[pi]

            svg_paths.append(bezier(gcx, y_l1_top + y_l1_h, pcx, y_l2_top, p_border, 1.8))

            node_divs.append(
                f'<div style="position:absolute; left:{pcx - l2_w/2:.1f}px; top:{y_l2_top}px; width:{l2_w}px; height:{y_l2_h}px; '
                f'background:{p_bg}; border:1.8px solid {p_border}; border-radius:9px; text-align:center; padding-top:6px;">'
                f'<div style="font-family:\'Shobhika\',serif; font-size:18px; font-weight:700; color:{p_txt}; line-height:1.15;">{p_name}</div>'
                f'<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:11px; color:{p_txt};">२ रूपाणि</div>'
                f'</div>'
            )

            # Two final leaf nodes: अननुनासिकः (left), अनुनासिकः (right)
            leaves = [
                (px, form_an, "अन.", "#C4CED8", "#F6F8FA", "#2F3B47", "#64748B"),
                (px + leaf_w + g_pair, form_nu, "अनु.", "#9A7AC7", "#F5F0FC", "#513182", "#7C5AA8"),
            ]
            for lx, l_form, l_tag, l_bdr, l_bg, l_col, l_line in leaves:
                lcx = lx + leaf_w / 2
                svg_paths.append(bezier(pcx, y_l2_top + y_l2_h, lcx, y_leaf_top, l_line, 1.5))
                num_str = dev_nums[leaf_idx]
                leaf_idx += 1
                node_divs.append(
                    f'<div style="position:absolute; left:{lx:.1f}px; top:{y_leaf_top}px; width:{leaf_w}px; height:{y_leaf_h}px; '
                    f'background:{l_bg}; border:1.6px solid {l_bdr}; border-radius:9px; text-align:center; padding-top:5px;">'
                    f'<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:11px; font-weight:600; color:{l_col}; line-height:1.1;">{l_tag}</div>'
                    f'<div style="font-family:\'Shobhika\',serif; font-size:27px; font-weight:700; color:{l_col}; line-height:1.85; margin-top:4px;">{l_form}</div>'
                    f'<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:11px; color:#8A8276; margin-top:2px;">{num_str}</div>'
                    f'</div>'
                )

    # Subtle level guide labels on left & right of root row / level rows
    level_pills = """
    <div style="text-align:center; margin-bottom:8px;">
      <span class="pill" style="font-size:13px; padding:3px 11px; margin:0 4px; background:#FFFDF9; border-color:#DFC8A8; color:#8C4A22;">स्तरः १ — मात्रा (३)</span>
      <span class="pill" style="font-size:13px; padding:3px 11px; margin:0 4px; background:#F4F8FE; border-color:#9EBDF0; color:#1B428A;">स्तरः २ — स्वरः (३ × ३ = ९)</span>
      <span class="pill ananunasika-bg" style="font-size:13px; padding:3px 11px; margin:0 4px;">अन. = अननुनासिकः (९)</span>
      <span class="pill anunasika-bg" style="font-size:13px; padding:3px 11px; margin:0 4px;">अनु. = अनुनासिकः ँ (९)</span>
      <span class="pill" style="font-size:13px; padding:3px 11px; margin:0 4px; background:#F3E8DC; border-color:#E2CDB8; color:#7A3C15;">अन्तिमपत्राणि = १८</span>
    </div>
    """

    body = f"""
    {level_pills}
    <div style="position:relative; width:1088px; height:504px; margin:0 auto;">
      <svg viewBox="0 0 1088 504" width="1088" height="504" style="position:absolute; top:0; left:0;">
        {''.join(svg_paths)}
      </svg>
      {''.join(node_divs)}
    </div>

    <div class="loc-strip" style="margin-top:8px; margin-bottom:0; padding:8px 16px; font-size:15px;">
      <span class="loc-label">एवमेव अन्ये स्वराः —</span>
      <strong>अ, इ, उ, ऋ</strong> = १८ पत्राणि (समानः वृक्षः) &nbsp;|&nbsp;
      <strong>ऌ</strong> = १२ पत्राणि <span style="color:#6E665C;">(दीर्घशाखा नास्ति)</span> &nbsp;|&nbsp;
      <strong>ए, ऐ, ओ, औ</strong> = १२ पत्राणि <span style="color:#6E665C;">(ह्रस्वशाखा नास्ति)</span>
    </div>
    """
    return page_shell(
        "१५", "अकार-अष्टादशभेद-वृक्षः", "१ स्वरः → ३ मात्राः → ९ स्वराः → १८ अन्तिमपत्राणि",
        body,
        "सापेक्षविभागः — मात्रा (१ : २ : ३) तथा स्वरः (उदात्त-अनुदात्त-स्वरिताः) वक्तृ-आधारसापेक्षाः",
        "अ-स्वरस्य सम्पूर्णः १८-भेद-वृक्षः"
    )


# ---------------------------------------------------------------------------
# 16. उपध्मानीयः तथा जिह्वामूलीयः (अर्धविसर्गः / अयोगवाहाः)
# ---------------------------------------------------------------------------
def build_16_upadhmaniya() -> str:
    body = """
    <div class="loc-strip" style="margin-bottom:12px;">
      <span class="loc-label">अर्धविसर्गः (अयोगवाहौ):</span>
      विसर्गः (ः) यदा <strong>प्, फ्</strong> इत्येतयोः पूर्वं भवति तदा <strong>उपध्मानीयः (ᳶ)</strong>, यदा <strong>क्, ख्</strong> इत्येतयोः पूर्वं भवति तदा <strong>जिह्वामूलीयः (ᳵ)</strong>।
    </div>

    <table style="width:calc(100% + 22px); margin:0 -11px 12px -11px; table-layout:fixed; border-collapse:separate; border-spacing:11px 0;">
      <tr>
        <!-- Upadhmaniya Card -->
        <td style="background:#FFFFFF; border:2px solid #9A7AC7; border-top:5px solid #6B46A6; border-radius:14px; padding:16px 20px; vertical-align:top;">
          <table style="width:100%; border-collapse:collapse; margin-bottom:10px;">
            <tr>
              <td>
                <div style="font-family:'Shobhika',serif; font-size:29px; font-weight:700; color:#513182;">१. उपध्मानीयः</div>
                <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6A4B9C; font-weight:600;">गजकुम्भाकृतिः अर्धविसर्गः (प्, फ् पूर्वम्)</div>
              </td>
              <td style="text-align:right;">
                <span style="display:inline-block; background:#F5F0FC; border:1.5px solid #9A7AC7; border-radius:11px; padding:4px 16px; font-family:'Shobhika',serif; font-size:46px; font-weight:700; color:#513182; line-height:1.15;">ᳶप &nbsp;ᳶफ</span>
              </td>
            </tr>
          </table>

          <div style="background:#FAF7FD; border:1px solid #DFD2F0; border-radius:9px; padding:9px 14px; margin-bottom:10px;">
            <div style="font-family:'Shobhika',serif; font-size:21px; font-weight:700; color:#513182;">उपूपध्मानीयानाम् ओष्ठौ।</div>
            <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#5A4973;">उच्चारणस्थानम् — <strong>ओष्ठौ</strong> (ओष्ठाभ्यां मृदुः वायुनिर्गमः)</div>
          </div>

          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; font-weight:700; color:#6E3B1B; margin-bottom:6px;">सन्धि-उदाहरणानि</div>
          <table style="width:100%; border-collapse:collapse; font-family:'Shobhika',serif; font-size:21px; color:#1D1B18;">
            <tr><td style="padding:4px 0; border-bottom:1px solid #EFEAE0;">रामः + पठति</td><td style="text-align:center; color:#9A9286;">→</td><td style="text-align:right; font-weight:700; color:#513182;">रामᳶपठति</td></tr>
            <tr><td style="padding:4px 0; border-bottom:1px solid #EFEAE0;">वृक्षः + फलति</td><td style="text-align:center; color:#9A9286;">→</td><td style="text-align:right; font-weight:700; color:#513182;">वृक्षᳶफलति</td></tr>
            <tr><td style="padding:4px 0;">पयः + पानम्</td><td style="text-align:center; color:#9A9286;">→</td><td style="text-align:right; font-weight:700; color:#513182;">पयᳶपानम्</td></tr>
          </table>
        </td>

        <!-- Jihvamuliya Card -->
        <td style="background:#FFFFFF; border:2px solid #DF934D; border-top:5px solid #B45309; border-radius:14px; padding:16px 20px; vertical-align:top;">
          <table style="width:100%; border-collapse:collapse; margin-bottom:10px;">
            <tr>
              <td>
                <div style="font-family:'Shobhika',serif; font-size:29px; font-weight:700; color:#9A410E;">२. जिह्वामूलीयः</div>
                <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#9A5B2C; font-weight:600;">वज्राकृतिः अर्धविसर्गः (क्, ख् पूर्वम्)</div>
              </td>
              <td style="text-align:right;">
                <span style="display:inline-block; background:#FFF7ED; border:1.5px solid #DF934D; border-radius:11px; padding:4px 16px; font-family:'Shobhika',serif; font-size:46px; font-weight:700; color:#9A410E; line-height:1.15;">ᳵक &nbsp;ᳵख</span>
              </td>
            </tr>
          </table>

          <div style="background:#FFFBF5; border:1px solid #EBD4B7; border-radius:9px; padding:9px 14px; margin-bottom:10px;">
            <div style="font-family:'Shobhika',serif; font-size:21px; font-weight:700; color:#9A410E;">जिह्वामूलीयस्य जिह्वामूलम्।</div>
            <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; color:#6E4E35;">उच्चारणस्थानम् — <strong>जिह्वामूलम्</strong> (जिह्वामूले घर्षणवायुः)</div>
          </div>

          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; font-weight:700; color:#6E3B1B; margin-bottom:6px;">सन्धि-उदाहरणानि</div>
          <table style="width:100%; border-collapse:collapse; font-family:'Shobhika',serif; font-size:21px; color:#1D1B18;">
            <tr><td style="padding:4px 0; border-bottom:1px solid #EFEAE0;">रामः + करोति</td><td style="text-align:center; color:#9A9286;">→</td><td style="text-align:right; font-weight:700; color:#9A410E;">रामᳵकरोति</td></tr>
            <tr><td style="padding:4px 0; border-bottom:1px solid #EFEAE0;">बालः + खादति</td><td style="text-align:center; color:#9A9286;">→</td><td style="text-align:right; font-weight:700; color:#9A410E;">बालᳵखादति</td></tr>
            <tr><td style="padding:4px 0;">मनः + कामना</td><td style="text-align:center; color:#9A9286;">→</td><td style="text-align:right; font-weight:700; color:#9A410E;">मनᳵकामना</td></tr>
          </table>
        </td>
      </tr>
    </table>

    <div class="sec-title" style="margin-bottom:6px;">सर्वे अयोगवाहाः तथा चन्द्रबिन्दुः <span class="sec-sub">(स्थानसहिताः)</span></div>
    <table style="width:calc(100% + 16px); margin:0 -8px; table-layout:fixed; border-collapse:separate; border-spacing:8px 0;">
      <tr>
        <td style="background:#FFFFFF; border:1.5px solid #DDD6C8; border-radius:10px; padding:8px 10px; text-align:center;">
          <div style="font-family:'Shobhika',serif; font-size:28px; font-weight:700; color:#4E3178;">अं (ं)</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#1D1B18;">अनुस्वारः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; color:#6B645A;">नासिका</div>
        </td>
        <td style="background:#FFFFFF; border:1.5px solid #DDD6C8; border-radius:10px; padding:8px 10px; text-align:center;">
          <div style="font-family:'Shobhika',serif; font-size:28px; font-weight:700; color:#4E3178;">अः (ः)</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#1D1B18;">विसर्गः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; color:#6B645A;">कण्ठः</div>
        </td>
        <td style="background:#FFFBF5; border:1.5px solid #DF934D; border-radius:10px; padding:8px 10px; text-align:center;">
          <div style="font-family:'Shobhika',serif; font-size:28px; font-weight:700; color:#9A410E;">ᳵक ᳵख</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#1D1B18;">जिह्वामूलीयः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; color:#6B645A;">जिह्वामूलम्</div>
        </td>
        <td style="background:#F8F4FD; border:1.5px solid #9A7AC7; border-radius:10px; padding:8px 10px; text-align:center;">
          <div style="font-family:'Shobhika',serif; font-size:28px; font-weight:700; color:#513182;">ᳶप ᳶफ</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#1D1B18;">उपध्मानीयः</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; color:#6B645A;">ओष्ठौ</div>
        </td>
        <td style="background:#FFFFFF; border:1.5px solid #DDD6C8; border-radius:10px; padding:8px 10px; text-align:center;">
          <div style="font-family:'Shobhika',serif; font-size:28px; font-weight:700; color:#0E5C4E;">अँ (ँ)</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#1D1B18;">चन्द्रबिन्दुः (अनुनासिकः)</div>
          <div style="font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; color:#6B645A;">मुखम् + नासिका</div>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "१६", "उपध्मानीयः तथा जिह्वामूलीयः", "अर्धविसर्गः • क-ख-प-फ पूर्वम्",
        body,
        "कु-प्वोः ᳵक ᳶपौ च (अर्धविसर्गः वैकल्पिकः सन्धिः)", "ओष्ठ्यः उपध्मानीयः • जिह्वामूलीयः"
    )


# ---------------------------------------------------------------------------
# 17. उच्चारणस्थान-सूत्राणि (All 11 Classical Points of Articulation Sutras)
# ---------------------------------------------------------------------------
def build_17_uccharana_sthani() -> str:
    sutras = [
        ("१",  "अकुहविसर्जनीयानां कण्ठः।",      "कण्ठः",       "अ, कु, ह, ः",        "अ, आ, क् ख् ग् घ् ङ्, ह्, ः",           "#FEF2F2", "#DF7B74", "#9F1C14"),
        ("२",  "इचुयशानां तालु।",               "तालु",        "इ, चु, य, श",        "इ, ई, च् छ् ज् झ् ञ्, य्, श्",           "#FFF7ED", "#DF934D", "#9A410E"),
        ("३",  "ऋटुरषाणां मूर्धा।",             "मूर्धा",      "ऋ, टु, र, ष",        "ऋ, ॠ, ट् ठ् ड् ढ् ण्, र्, ष्",           "#FEFCE8", "#D4B342", "#7A5D0B"),
        ("४",  "ऌतुलसानां दन्ताः।",             "दन्ताः",      "ऌ, तु, ल, स",        "ऌ, त् थ् द् ध् न्, ल्, स्",             "#ECFDF5", "#61B894", "#0E5C4E"),
        ("५",  "उपूपध्मानीयानाम् ओष्ठौ।",       "ओष्ठौ",       "उ, पु, ᳶप ᳶफ",       "उ, ऊ, प् फ् ब् भ् म्, उपध्मानीयः",      "#EFF6FF", "#6E9BE8", "#1B428A"),
        ("६",  "ञमङणनानां नासिका च।",          "नासिका च",    "ञ, म, ङ, ण, न",      "ङ्, ञ्, ण्, न्, म् (स्वस्थानम् + नासिका)", "#F5F0FC", "#9A7AC7", "#513182"),
        ("७",  "एदैतोः कण्ठतालु।",              "कण्ठतालु",    "ए, ऐ",               "ए (अ+इ), ऐ (अ+ए)",                      "#FFFDF6", "#D9B789", "#7D4818"),
        ("८",  "ओदौतोः कण्ठोष्ठम्।",            "कण्ठोष्ठम्",  "ओ, औ",               "ओ (अ+उ), औ (अ+ओ)",                      "#FFFDF6", "#D9B789", "#7D4818"),
        ("९",  "वकारस्य दन्तोष्ठम्।",           "दन्तोष्ठम्",  "व्",                 "व् (अन्तःस्थः — दन्तोष्ठ्यः)",           "#F2FBF7", "#8ACBB0", "#0E5C4E"),
        ("१०", "जिह्वामूलीयस्य जिह्वामूलम्।",   "जिह्वामूलम्", "ᳵक, ᳵख",             "ककारात् खकारात् वा प्राक् अर्धविसर्गः",   "#FFF7ED", "#DF934D", "#9A410E"),
        ("११", "नासिका अनुस्वारस्य।",           "नासिका",      "अं (ं) • अँ (ँ)",    "अनुस्वारः (ं — नासिका) • चन्द्रबिन्दुः (ँ — मुखनासिका)", "#F5F0FC", "#9A7AC7", "#513182"),
    ]

    rows_html = []
    for num, sut, sthana, short_v, exp_v, bg, bdr, col in sutras:
        rows_html.append(f"""
        <tr>
          <td style="text-align:center; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:700; color:#8C4A22; padding:4px 4px; border-bottom:1px solid #EFEAE0;">{num}</td>
          <td style="font-family:'Shobhika',serif; font-size:19px; font-weight:700; color:#1D1B18; padding:4px 8px; border-bottom:1px solid #EFEAE0; white-space:nowrap;">{sut}</td>
          <td style="text-align:center; padding:3px 6px; border-bottom:1px solid #EFEAE0;">
            <span style="display:inline-block; min-width:96px; padding:2px 9px; border-radius:999px; border:1px solid {bdr}; background:{bg}; color:{col}; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:700; white-space:nowrap;">{sthana}</span>
          </td>
          <td style="font-family:'Shobhika',serif; font-size:18px; font-weight:700; color:#4A4238; padding:4px 8px; border-bottom:1px solid #EFEAE0; white-space:nowrap;">{short_v}</td>
          <td style="font-family:'Shobhika',serif; font-size:17px; color:#4B443B; padding:4px 8px; border-bottom:1px solid #EFEAE0;">{exp_v}</td>
        </tr>
        """)

    body = f"""
    <div class="loc-strip" style="margin-bottom:10px; padding:7px 14px; font-size:14px;">
      <span class="loc-label">संक्षिप्त-वर्गसङ्केताः (उदितः):</span>
      <strong>कु</strong> = क्–ङ् &nbsp;•&nbsp;
      <strong>चु</strong> = च्–ञ् &nbsp;•&nbsp;
      <strong>टु</strong> = ट्–ण् &nbsp;•&nbsp;
      <strong>तु</strong> = त्–न् &nbsp;•&nbsp;
      <strong>पु</strong> = प्–म् &nbsp;&nbsp;|&nbsp;&nbsp;
      <strong>ँ</strong> = चन्द्रबिन्दुः (मुखनासिकावचनो ऽनुनासिकः)
    </div>

    <table style="width:100%; border-collapse:collapse; background:#FFFFFF; border:1.5px solid #E2DBD0; border-radius:11px; overflow:hidden;">
      <thead>
        <tr style="background:#F5F1E8; border-bottom:1.5px solid #DED7C9;">
          <th style="width:36px; text-align:center; padding:6px 4px; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; color:#6E3B1B;">#</th>
          <th style="width:285px; text-align:left; padding:6px 8px; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; color:#4B443B;">उच्चारणस्थान-सूत्रम्</th>
          <th style="width:124px; text-align:center; padding:6px 6px; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; color:#4B443B;">स्थानम्</th>
          <th style="width:155px; text-align:left; padding:6px 8px; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; color:#4B443B;">संक्षिप्तवर्णाः</th>
          <th style="text-align:left; padding:6px 8px; font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; color:#4B443B;">विस्तारः (सर्वे वर्णाः)</th>
        </tr>
      </thead>
      <tbody>
        {''.join(rows_html)}
      </tbody>
    </table>
    """
    return page_shell(
        "१७", "उच्चारणस्थान-सूत्राणि", "कु-चु-टु-तु-पु संक्षिप्तवर्गैः एकादश सूत्राणि",
        body,
        "पाणिनीयशिक्षा • सिद्धान्तकौमुदी (अष्टौ स्थानानि वर्णानाम् — उरः कण्ठः शिरस्तथा, जिह्वामूलं च दन्ताश्च नासिकोष्ठौ च तालु च)",
        "एकादश उच्चारणस्थान-सूत्राणि"
    )


# ---------------------------------------------------------------------------
# 18. माहेश्वरसूत्राणि तथा प्रत्याहाराः (14 Shiva Sutras & Pratyahara Guide)
# ---------------------------------------------------------------------------
def build_18_maheshwara() -> str:
    sutras_left = [
        ("१",  ["अ", "इ", "उ"],             "ण्", "स्वराः"),
        ("२",  ["ऋ", "ऌ"],                  "क्", "स्वराः"),
        ("३",  ["ए", "ओ"],                  "ङ्", "स्वराः"),
        ("४",  ["ऐ", "औ"],                  "च्", "स्वराः"),
        ("५",  ["ह", "य", "व", "र"],        "ट्", "अन्तःस्थाः"),
        ("६",  ["ल"],                       "ण्", "अन्तःस्थाः"),
        ("७",  ["ञ", "म", "ङ", "ण", "न"],   "म्", "पञ्चमाः"),
    ]
    sutras_right = [
        ("८",  ["झ", "भ"],                  "ञ्", "चतुर्थाः"),
        ("९",  ["घ", "ढ", "ध"],             "ष्", "चतुर्थाः"),
        ("१०", ["ज", "ब", "ग", "ड", "द"],   "श्", "तृतीयाः"),
        ("११", ["ख", "फ", "छ", "ठ", "थ", "च", "ट", "त"], "व्", "द्वितीयाः + प्रथमाः"),
        ("१२", ["क", "प"],                  "य्", "प्रथमाः"),
        ("१३", ["श", "ष", "स"],             "र्", "ऊष्माणः"),
        ("१४", ["ह"],                       "ल्", "ऊष्मा"),
    ]

    def render_sutra_col(items, is_swar_top=False):
        trs = []
        for idx, (num, letters, it_char, note) in enumerate(items):
            is_swar = is_swar_top and idx < 4
            row_bg = "#FFFBF5" if is_swar else "#FFFFFF"
            chips = "".join(
                f'<span style="display:inline-block; min-width:28px; text-align:center; font-family:\'Shobhika\',serif; font-size:22px; font-weight:700; color:#1D1B18; margin-right:2px; line-height:1.15;">{c}</span>'
                for c in letters
            )
            it_chip = (
                f'<span style="display:inline-block; min-width:30px; text-align:center; background:#FEF2F2; border:1.5px solid #DF7B74; border-radius:6px; '
                f'font-family:\'Shobhika\',serif; font-size:21px; font-weight:700; color:#9F1C14; padding:0 4px; line-height:1.15;">{it_char}</span>'
            )
            trs.append(f"""
            <tr style="background:{row_bg};">
              <td style="width:30px; text-align:center; font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; font-weight:700; color:#8C4A22; padding:3px 4px; border-bottom:1px solid #EFEAE0;">{num}</td>
              <td style="padding:3px 6px; border-bottom:1px solid #EFEAE0; white-space:nowrap;">{chips}{it_chip}</td>
              <td style="text-align:right; font-family:'Kohinoor Devanagari',sans-serif; font-size:12px; color:#776F64; padding:3px 8px; border-bottom:1px solid #EFEAE0; white-space:nowrap;">{note}</td>
            </tr>
            """)
        return (
            '<table style="width:100%; border-collapse:collapse; background:#FFFFFF; border:1.5px solid #E2DBD0; border-radius:11px; overflow:hidden;">'
            + "".join(trs)
            + "</table>"
        )

    pratyas = [
        ("अच्", "१–४",  "सर्वे स्वराः (९)"),
        ("हल्", "५–१४", "सर्वे व्यञ्जनानि (३३)"),
        ("अल्", "१–१४", "सम्पूर्णवर्णमाला"),
        ("अक्", "१–२",  "अ, इ, उ, ऋ, ऌ"),
        ("इक्", "१–२",  "इ, उ, ऋ, ऌ"),
        ("एच्", "३–४",  "ए, ओ, ऐ, औ"),
        ("यण्", "५–६",  "य्, व्, र्, ल् (अन्तःस्थाः)"),
        ("शल्", "१३–१४","श्, ष्, स्, ह् (ऊष्माणः)"),
        ("खर्", "११–१३","कर्कशव्यञ्जनानि (१३)"),
        ("हश्", "५–१०", "मृदुव्यञ्जनानि (२०)"),
        ("जश्", "१०",   "ज्, ब्, ग्, ड्, द् (तृतीयाः)"),
        ("झल्", "८–१४", "वर्ग १–४ + ऊष्माणः (२४)"),
    ]

    pratya_cells = []
    for r in range(0, len(pratyas), 4):
        tds = []
        for p, rng, desc in pratyas[r:r+4]:
            tds.append(
                f'<td style="background:#FFFFFF; border:1.5px solid #E2DBD0; border-radius:8px; padding:4px 9px; vertical-align:middle;">'
                f'<span style="font-family:\'Shobhika\',serif; font-size:20px; font-weight:700; color:#8C4A22;">{p}</span> '
                f'<span style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:11px; color:#8A8175;">({rng})</span>'
                f'<div style="font-family:\'Kohinoor Devanagari\',sans-serif; font-size:12px; color:#453F37; line-height:1.25;">{desc}</div>'
                f'</td>'
            )
        pratya_cells.append("<tr>" + "".join(tds) + "</tr>")

    body = f"""
    <div class="loc-strip" style="margin-bottom:8px; padding:6px 14px; font-size:14px;">
      <span class="loc-label">आदिरन्त्येन सहेता:</span>
      आदिवर्णः + अन्त्यः <span style="color:#9F1C14; font-weight:700;">इत्-वर्णः (रक्तकोष्ठे)</span> = <strong>प्रत्याहारः</strong> &nbsp;|&nbsp;
      मध्ये स्थिताः सर्वे वर्णाः गृह्यन्ते, किन्तु <strong>इत्-वर्णाः त्यज्यन्ते</strong>। &nbsp;(१–४ स्वराः • ५–१४ व्यञ्जनानि)
    </div>

    <table style="width:calc(100% + 16px); margin:0 -8px 8px -8px; table-layout:fixed; border-collapse:separate; border-spacing:8px 0;">
      <tr>
        <td style="vertical-align:top;">{render_sutra_col(sutras_left, is_swar_top=True)}</td>
        <td style="vertical-align:top;">{render_sutra_col(sutras_right, is_swar_top=False)}</td>
      </tr>
    </table>

    <div class="sec-title" style="margin-bottom:4px; font-size:15px;">प्रमुख-प्रत्याहाराः <span class="sec-sub">(४२ प्रसिद्धेषु मुख्यतमाः १२)</span></div>
    <table style="width:calc(100% + 10px); margin:0 -5px; table-layout:fixed; border-collapse:separate; border-spacing:5px 5px;">
      {''.join(pratya_cells)}
    </table>
    """
    return page_shell(
        "१८", "माहेश्वरसूत्राणि तथा प्रत्याहाराः", "चतुर्दश शिवसूत्राणि (१–१४)",
        body,
        "हकारादिषु अकारः उच्चारणार्थः • लण्-मध्ये तु इत्संज्ञकः (र-प्रत्याहाराय) • ण् द्विधा (सूत्रम् १ तथा ६)",
        "प्रत्याहारसूत्रम् — आदिरन्त्येन सहेता"
    )


# ---------------------------------------------------------------------------
# 19. वर्णमाला-स्थानमानचित्रम् (Complete Master Location Map!)
# ---------------------------------------------------------------------------
def build_19_master_map() -> str:
    swar_order = [
        ("अ", ""), ("आ", "dirgha"), ("इ", ""), ("ई", "dirgha"),
        ("उ", ""), ("ऊ", "dirgha"), ("ऋ", ""), ("ॠ", "dirgha"),
        ("ऌ", ""), ("ए", "samyukta"), ("ऐ", "samyukta"),
        ("ओ", "samyukta"), ("औ", "samyukta"),
    ]
    swar_only_chips = "".join(
        f'<span class="map-chip {cls}">{c}</span>' for c, cls in swar_order
    )
    ayoga_chips = "".join(
        f'<span class="map-chip ayoga">{c}</span>' for c in ["अं", "अः"]
    )

    rows = []
    for name, _, short_sthana, letters in VARGAS:
        tds = []
        for idx, ch in enumerate(letters):
            km_cls = "karkasha-bg" if idx in (0, 1) else "mridu-bg"
            ring = " anunasika-ring" if idx == 4 else ""
            tag = '<span class="prana-tag prana-maha">म</span>' if idx in (1, 3) else '<span class="prana-tag prana-alpa">अ</span>'
            tds.append(f'<td class="{km_cls}{ring}">{tag}{ch}</td>')
        rows.append(
            f'<tr><th class="map-row-h">{name} <span style="font-weight:400; color:#7A4726;">({short_sthana})</span></th>{"".join(tds)}</tr>'
        )
    rows_html = "\n".join(rows)

    ant_html = "".join(
        f'<span class="mini-tile mridu-bg" style="position:relative; width:64px; height:46px; line-height:46px; font-size:28px;"><span class="prana-tag prana-alpa">अ</span>{ch}</span>'
        for ch in ANTASTHA
    )
    ush_html = "".join(
        f'<span class="mini-tile {"mridu-bg" if ch == "ह्" else "karkasha-bg"}" style="position:relative; width:64px; height:46px; line-height:46px; font-size:28px;"><span class="prana-tag prana-maha">म</span>{ch}</span>'
        for ch in USHMA
    )

    body = f"""
    <div style="margin-bottom:8px; font-family:'Kohinoor Devanagari',sans-serif; font-size:14px; text-align:center;">
      <span class="pill karkasha-bg" style="font-size:13px; padding:3px 10px; margin:0 3px;">रक्तः = कर्कश (१३)</span>
      <span class="pill mridu-bg" style="font-size:13px; padding:3px 10px; margin:0 3px;">हरितः = मृदु (२०)</span>
      <span class="pill alpaprana-bg" style="font-size:13px; padding:3px 10px; margin:0 3px;"><strong>अ</strong> = अल्पप्राणः (१९: १, ३, ५ + य्–व्)</span>
      <span class="pill mahaprana-bg" style="font-size:13px; padding:3px 10px; margin:0 3px;"><strong>म</strong> = महाप्राणः (१४: २, ४ + श्–ह्)</span>
      <span class="pill" style="font-size:13px; padding:3px 10px; margin:0 3px; border-bottom:3px solid #7C5AA8; color:#5B3A8C;">५-स्तम्भः = अनुनासिकाः</span>
    </div>

    <div class="map-swar-box">
      <table style="width:100%; border-collapse:collapse;">
        <tr>
          <td style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#6E3B1B; padding-bottom:5px;">
            स्वराः (क्रमः १–१३ • ह्रस्व / दीर्घ / संयुक्त)
          </td>
          <td style="font-family:'Kohinoor Devanagari',sans-serif; font-size:13px; font-weight:600; color:#4E3178; text-align:right; padding-bottom:5px;">
            अयोगवाहाः (१४–१५)
          </td>
        </tr>
        <tr>
          <td style="white-space:nowrap;">{swar_only_chips}</td>
          <td style="white-space:nowrap; text-align:right;">{ayoga_chips}</td>
        </tr>
      </table>
    </div>

    <table class="map-matrix">
      <colgroup>
        <col style="width:165px;"><col><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th class="map-row-h" style="color:#6E3B1B;">स्पर्शाः (१६–४०)</th>
          <th class="karkasha-bg">१ • कर्कश<br><span style="color:#1B428A;">अल्पप्राणः</span></th>
          <th class="karkasha-bg">२ • कर्कश<br><span style="color:#9A410E;">महाप्राणः</span></th>
          <th class="mridu-bg">३ • मृदु<br><span style="color:#1B428A;">अल्पप्राणः</span></th>
          <th class="mridu-bg">४ • मृदु<br><span style="color:#9A410E;">महाप्राणः</span></th>
          <th class="mridu-bg anunasika-ring">५ • मृदु • अनुनासिकः<br><span style="color:#1B428A;">अल्पप्राणः</span></th>
        </tr>
      </thead>
      <tbody>
        {rows_html}
      </tbody>
    </table>

    <table class="avargiya-tbl" style="margin-top:8px;">
      <tr>
        <td class="avargiya-cell" style="padding:8px 14px;">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="font-size:15px;">अन्तःस्थाः (४१–४४)<br><span style="font-weight:400; font-size:13px; color:#0E5C4E;">मृदु • अल्पप्राणाः</span></td>
            <td class="av-tiles-cell">{ant_html}</td>
          </tr></table>
        </td>
        <td class="avargiya-cell" style="padding:8px 14px;">
          <table class="inner-av-tbl"><tr>
            <td class="av-label" style="font-size:15px;">ऊष्माणः (४५–४८)<br><span style="font-weight:400; font-size:13px; color:#9A410E;">महाप्राणाः (३ कर्कश + ह् मृदु)</span></td>
            <td class="av-tiles-cell">{ush_html}</td>
          </tr></table>
        </td>
      </tr>
    </table>
    """
    return page_shell(
        "१९", "वर्णमाला-स्थानमानचित्रम्", "सम्पूर्णः ४८-वर्ण-विभागः एकस्मिन् पटले",
        body,
        "स्वराः (१–१३) • अयोगवाहाः (१४–१५) • स्पर्शाः (१६–४०) • अन्तःस्थाः (४१–४४) • ऊष्माणः (४५–४८)",
        "सम्पूर्णसंस्कृतवर्णमाला"
    )


CHARTS = [
    ("01_वर्णः", build_01_varna),
    ("02_अक्षरम्", build_02_akshara),
    ("03_स्वराः_अयोगवाहाः", build_03_swar),
    ("04_व्यञ्जनानि", build_04_vyanjan),
    ("05_कर्कश_मृदु_व्यञ्जनानि", build_05_karkash_mridu),
    ("06_स्पर्शव्यञ्जनानि", build_06_sparsha),
    ("07_अन्तःस्थव्यञ्जनानि", build_07_antastha),
    ("08_ऊष्मव्यञ्जनानि", build_08_ushma),
    ("09_अल्पप्राणव्यञ्जनानि", build_09_alpaprana),
    ("10_महाप्राणव्यञ्जनानि", build_10_mahaprana),
    ("11_अनुनासिक_अननुनासिक_व्यञ्जनानि", build_11_anunasika),
    ("12_स्वरभेदाः_त्रिस्तरीयविभागः", build_12_swar_levels),
    ("13_अष्टादशस्वरभेदतालिका", build_13_eighteen_swars),
    ("14_स्वरभेद_लेखनचिह्नानि", build_14_swar_symbols),
    ("15_अकार_अष्टादशभेद_वृक्षः", build_15_swar_tree),
    ("16_उपध्मानीय_जिह्वामूलीयः", build_16_upadhmaniya),
    ("17_उच्चारणस्थान_सूत्राणि", build_17_uccharana_sthani),
    ("18_माहेश्वरसूत्राणि_प्रत्याहाराः", build_18_maheshwara),
    ("19_वर्णमाला_स्थानमानचित्रम्", build_19_master_map),
]


def render_pdf(html_content: str, out_pdf: Path) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".html", encoding="utf-8", delete=False) as tmp:
        tmp.write(html_content)
        tmp_path = tmp.name
    try:
        subprocess.run(
            ["weasyprint", tmp_path, str(out_pdf)],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
    finally:
        os.unlink(tmp_path)


def pdf_to_png(pdf_path: Path, png_path: Path, dpi: int = 200) -> None:
    prefix = str(png_path.with_suffix(""))
    subprocess.run(
        ["pdftoppm", "-png", "-r", str(dpi), "-singlefile", str(pdf_path), prefix],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )


def main() -> None:
    PDF_DIR.mkdir(parents=True, exist_ok=True)
    IMG_DIR.mkdir(parents=True, exist_ok=True)

    all_pages = []
    for slug, builder in CHARTS:
        page_html = builder()
        all_pages.append(page_html)

        pdf_out = PDF_DIR / f"{slug}.pdf"
        png_out = IMG_DIR / f"{slug}.png"

        render_pdf(wrap_html(page_html), pdf_out)
        pdf_to_png(pdf_out, png_out, dpi=200)
        print(f"Generated: {pdf_out.name} & {png_out.name}", flush=True)

    combined_pdf = PDF_DIR / "00_सम्पूर्ण_संस्कृत_वर्णमाला.pdf"
    render_pdf(wrap_html("\n".join(all_pages)), combined_pdf)
    print(f"Generated combined PDF: {combined_pdf.name}", flush=True)


if __name__ == "__main__":
    main()
