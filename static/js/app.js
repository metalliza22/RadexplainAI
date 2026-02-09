/**
 * RadExplain — Frontend Controller
 * Handles image upload, analysis requests, report rendering, and sentence explanations.
 */

document.addEventListener("DOMContentLoaded", () => {
    // ── Element refs ────────────────────────────────────────────────────────
    const splash = document.getElementById("splash");
    const app = document.getElementById("app");
    const btnStart = document.getElementById("btn-start");
    const btnBack = document.getElementById("btn-back");

    const dropzone = document.getElementById("dropzone");
    const fileInput = document.getElementById("file-input");
    const imageViewer = document.getElementById("image-viewer");
    const previewImage = document.getElementById("preview-image");
    const btnChange = document.getElementById("btn-change");
    const btnAnalyze = document.getElementById("btn-analyze");

    const stateEmpty = document.getElementById("state-empty");
    const stateReady = document.getElementById("state-ready");
    const stateLoading = document.getElementById("state-loading");
    const stateError = document.getElementById("state-error");
    const stateReport = document.getElementById("state-report");
    const errorText = document.getElementById("error-text");
    const reportContent = document.getElementById("report-content");
    const btnRetry = document.getElementById("btn-retry");

    const explainBox = document.getElementById("explain-box");
    const explainSentence = document.getElementById("explain-sentence");
    const explainContent = document.getElementById("explain-content");
    const explainLoading = document.getElementById("explain-loading");
    const explainText = document.getElementById("explain-text");
    const explainClose = document.getElementById("explain-close");
    const clickHint = document.getElementById("click-hint");

    // ── State ───────────────────────────────────────────────────────────────
    let currentFile = null;
    let imageBase64 = null;
    let imageMediaType = null;
    let currentAbort = null;

    // ── Navigation ──────────────────────────────────────────────────────────
    btnStart.addEventListener("click", () => {
        splash.style.display = "none";
        app.style.display = "flex";
    });

    btnBack.addEventListener("click", () => {
        app.style.display = "none";
        splash.style.display = "flex";
        resetAll();
    });

    // ── Dropzone ────────────────────────────────────────────────────────────
    dropzone.addEventListener("click", () => fileInput.click());

    dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("drag-over");
    });

    dropzone.addEventListener("dragleave", () => {
        dropzone.classList.remove("drag-over");
    });

    dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFile(file);
    });

    fileInput.addEventListener("change", () => {
        if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
    });

    btnChange.addEventListener("click", resetAll);

    btnAnalyze.addEventListener("click", analyzeImage);
    btnRetry.addEventListener("click", analyzeImage);

    explainClose.addEventListener("click", closeExplanation);

    // ── File Handling ────────────────────────────────────────────────────────
    function handleFile(file) {
        if (!file.type.startsWith("image/")) {
            showError("Please upload a valid image file (JPEG, PNG, WebP).");
            return;
        }

        currentFile = file;
        imageMediaType = file.type || "image/jpeg";

        // Preview
        const url = URL.createObjectURL(file);
        previewImage.src = url;
        dropzone.style.display = "none";
        imageViewer.style.display = "flex";

        // Convert to base64 for the explain endpoint
        const reader = new FileReader();
        reader.onload = () => {
            imageBase64 = reader.result.split(",")[1];
        };
        reader.readAsDataURL(file);

        // Update right panel
        showState("ready");
        closeExplanation();
    }

    function resetAll() {
        currentFile = null;
        imageBase64 = null;
        imageMediaType = null;
        previewImage.src = "";
        fileInput.value = "";

        dropzone.style.display = "flex";
        imageViewer.style.display = "none";

        showState("empty");
        closeExplanation();
        reportContent.innerHTML = "";

        if (currentAbort) {
            currentAbort.abort();
            currentAbort = null;
        }
    }

    // ── State Management ────────────────────────────────────────────────────
    function showState(state, errMsg) {
        stateEmpty.style.display = state === "empty" ? "flex" : "none";
        stateReady.style.display = state === "ready" ? "flex" : "none";
        stateLoading.style.display = state === "loading" ? "flex" : "none";
        stateError.style.display = state === "error" ? "flex" : "none";
        stateReport.style.display = state === "report" ? "block" : "none";

        if (state === "error" && errMsg) {
            errorText.textContent = errMsg;
        }

        // Hide analyze button when report is shown or loading
        if (state === "report" || state === "loading") {
            btnAnalyze.style.display = "none";
        } else if (currentFile) {
            btnAnalyze.style.display = "inline-flex";
        }
    }

    function showError(msg) {
        showState("error", msg);
    }

    // ── Analyze Image ────────────────────────────────────────────────────────
    async function analyzeImage() {
        if (!currentFile) return;

        showState("loading");
        closeExplanation();

        const formData = new FormData();
        formData.append("image", currentFile);

        try {
            currentAbort = new AbortController();
            const resp = await fetch("/analyze", {
                method: "POST",
                body: formData,
                signal: currentAbort.signal,
            });

            const data = await resp.json();

            if (!resp.ok || data.error) {
                throw new Error(data.error || `Server error ${resp.status}`);
            }

            renderReport(data.report);
            showState("report");
        } catch (e) {
            if (e.name === "AbortError") return;
            showError(e.message || "Failed to analyze image. Please try again.");
        }
    }

    // ── Report Rendering ─────────────────────────────────────────────────────
    function renderReport(text) {
        const sections = parseReport(text);
        reportContent.innerHTML = "";

        sections.forEach((section) => {
            const sectionEl = document.createElement("div");
            sectionEl.className = "report-section";

            const header = document.createElement("div");
            header.className = "section-header";
            header.innerHTML = `
                <span class="section-icon">${section.icon}</span>
                <span class="section-title">${section.title}</span>
            `;
            sectionEl.appendChild(header);

            section.content.forEach((line) => {
                const p = document.createElement("p");
                p.className = "finding-line";
                p.textContent = line;
                p.addEventListener("click", () => explainFinding(line, p));
                sectionEl.appendChild(p);
            });

            reportContent.appendChild(sectionEl);
        });
    }

    function parseReport(text) {
        const sectionDefs = [
            { key: "FINDINGS", icon: "🔍", pattern: /\*\*FINDINGS:\*\*/i },
            { key: "IMPRESSION", icon: "📋", pattern: /\*\*IMPRESSION:\*\*/i },
            { key: "RECOMMENDATIONS", icon: "💡", pattern: /\*\*RECOMMENDATIONS:\*\*/i },
        ];

        const lines = text.split("\n");
        const sections = [];
        let current = null;
        let currentLines = [];

        for (const line of lines) {
            const matched = sectionDefs.find((s) => s.pattern.test(line));
            if (matched) {
                if (current) {
                    sections.push({
                        ...current,
                        content: currentLines.filter((l) => l.trim()),
                    });
                }
                current = { key: matched.key, icon: matched.icon, title: matched.key };
                currentLines = [];
            } else if (current) {
                const cleaned = line.replace(/^\*\*.*?\*\*\s*/, "").trim();
                if (cleaned) currentLines.push(cleaned);
            }
        }

        if (current) {
            sections.push({
                ...current,
                content: currentLines.filter((l) => l.trim()),
            });
        }

        // Fallback if no sections parsed
        if (sections.length === 0 && text.trim()) {
            return [
                {
                    key: "ANALYSIS",
                    icon: "🔍",
                    title: "ANALYSIS",
                    content: text
                        .split("\n")
                        .filter((l) => l.trim())
                        .map((l) => l.replace(/^\*\*.*?\*\*\s*/, "").trim()),
                },
            ];
        }

        return sections;
    }

    // ── Sentence Explanation ─────────────────────────────────────────────────
    async function explainFinding(sentence, el) {
        if (!sentence || sentence.trim().length < 8) return;

        // Highlight active sentence
        document.querySelectorAll(".finding-line.active").forEach((e) =>
            e.classList.remove("active")
        );
        el.classList.add("active");

        // Show explain box
        explainSentence.textContent = `"${sentence}"`;
        explainText.textContent = "";
        explainLoading.style.display = "flex";
        explainBox.style.display = "block";

        try {
            const resp = await fetch("/explain", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    sentence: sentence,
                    image_base64: imageBase64,
                    media_type: imageMediaType,
                }),
            });

            const data = await resp.json();

            if (!resp.ok || data.error) {
                throw new Error(data.error || "Failed to generate explanation.");
            }

            explainLoading.style.display = "none";
            explainText.textContent = data.explanation;
        } catch (e) {
            explainLoading.style.display = "none";
            explainText.textContent = e.message || "Failed to generate explanation.";
            explainText.style.color = "#F87171";
        }
    }

    function closeExplanation() {
        explainBox.style.display = "none";
        explainText.textContent = "";
        explainText.style.color = "";
        document.querySelectorAll(".finding-line.active").forEach((e) =>
            e.classList.remove("active")
        );
    }
});
