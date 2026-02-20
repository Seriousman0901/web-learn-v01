// ==================== Blog App ====================

class BlogApp {
    constructor() {
        this.posts = [];
        this.currentPostIndex = 0;
        this.currentTheme = localStorage.getItem('theme') || 'light';

        this.init();
    }

    async init() {
        this.applyTheme();
        this.bindEvents();
        await this.loadPosts();
        this.renderPosts();
    }

    // Theme Management
    applyTheme() {
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        const icon = document.querySelector('.theme-icon');
        icon.textContent = this.currentTheme === 'dark' ? '☀️' : '🌙';
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
        localStorage.setItem('theme', this.currentTheme);
        this.applyTheme();
    }

    // Load posts from markdown files
    async loadPosts() {
        try {
            // Try to fetch the posts index
            const response = await fetch('posts/index.json');
            if (response.ok) {
                const index = await response.json();
                for (const post of index) {
                    const postContent = await this.fetchPost(post.file);
                    this.posts.push(this.parsePost(postContent, post.file));
                }
            } else {
                // Fallback: try to fetch individual posts
                const posts = [
                    'acadwrite：让你的论文拥有顶刊级的表达和结构.md'
                ];
                for (const filename of posts) {
                    try {
                        const content = await this.fetchPost(`posts/${filename}`);
                        if (content) {
                            this.posts.push(this.parsePost(content, filename));
                        }
                    } catch (e) {
                        console.log(`Could not load ${filename}`);
                    }
                }
            }
        } catch (error) {
            console.log('Running in local mode, using fallback data');
            this.loadSampleData();
        }

        // Update post count
        document.getElementById('postCount').textContent = this.posts.length;
    }

    async fetchPost(filename) {
        // Encode filename for URL (handles Chinese characters and special symbols)
        const encodedFilename = filename.split('/').map(part => encodeURIComponent(part)).join('/');
        const response = await fetch(encodedFilename);
        if (!response.ok) return null;
        return await response.text();
    }

    // Parse markdown frontmatter and content
    parsePost(content, filename) {
        // Check for YAML frontmatter
        const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/;
        const match = content.match(frontmatterRegex);

        let meta = {};
        let body = content;

        if (match) {
            // Parse YAML frontmatter
            const frontmatter = match[1];
            const lines = frontmatter.split('\n');
            for (const line of lines) {
                const colonIndex = line.indexOf(':');
                if (colonIndex > 0) {
                    const key = line.substring(0, colonIndex).trim();
                    const value = line.substring(colonIndex + 1).trim().replace(/^['"]|['"]$/g, '');
                    meta[key] = value;
                }
            }
            body = match[2];
        } else {
            // Extract title from first h1 if no frontmatter
            const h1Match = body.match(/^#\s+(.+)$/m);
            if (h1Match) {
                meta.title = h1Match[1].trim();
            }
        }

        // Extract first image for thumbnail
        const imgMatch = body.match(/!\[.*?\]\((https?:[^\s)]+)\)/);
        const image = imgMatch ? this.decodeUrl(imgMatch[1]) : null;

        // Extract excerpt (first paragraph)
        const excerptMatch = body.match(/^(?!#)(?!!\[)(.+)$/m);
        const excerpt = excerptMatch ? excerptMatch[1].substring(0, 150) + '...' : '点击查看全文';

        return {
            filename,
            title: meta.title || '未命名文章',
            date: meta.date || new Date().toISOString().split('T')[0],
            source: meta.source || '',
            image,
            excerpt,
            content: body,
            emoji: this.getRandomEmoji()
        };
    }

    // Decode URL-encoded image URLs
    decodeUrl(url) {
        try {
            return decodeURIComponent(url);
        } catch {
            return url;
        }
    }

    // Get random emoji for post card
    getRandomEmoji() {
        const emojis = ['📝', '💡', '🚀', '✨', '🎯', '💻', '📚', '🔬', '🎨', '🌟'];
        return emojis[Math.floor(Math.random() * emojis.length)];
    }

    // Render post cards
    renderPosts() {
        const grid = document.getElementById('postsGrid');

        if (this.posts.length === 0) {
            grid.innerHTML = `
                <div class="no-posts">
                    <div class="no-posts-emoji">📭</div>
                    <p>暂无文章，请将 Markdown 文件放入 posts 文件夹</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = this.posts.map((post, index) => `
            <article class="post-card" data-index="${index}">
                ${post.image ? `
                    <img src="${post.image}" alt="${post.title}" class="post-card-image"
                         loading="lazy" onerror="this.style.display='none'">
                ` : `
                    <div class="post-card-image" style="display:flex;align-items:center;justify-content:center;background:var(--bg-tertiary);">
                        <span style="font-size:3rem;">${post.emoji}</span>
                    </div>
                `}
                <div class="post-card-content">
                    <div class="post-card-meta">
                        <span>${post.date}</span>
                        ${post.source ? `<span>• ${post.source}</span>` : ''}
                    </div>
                    <h3 class="post-card-title">${this.escapeHtml(post.title)}</h3>
                    <p class="post-card-excerpt">${this.escapeHtml(post.excerpt)}</p>
                </div>
                <div class="post-card-footer">
                    <span class="post-card-emoji">${post.emoji}</span>
                    <span class="read-more">阅读更多 <span>→</span></span>
                </div>
            </article>
        `).join('');

        // Bind click events
        grid.querySelectorAll('.post-card').forEach(card => {
            card.addEventListener('click', () => {
                this.openModal(parseInt(card.dataset.index));
            });
        });
    }

    // Open modal with post content
    openModal(index) {
        this.currentPostIndex = index;
        const post = this.posts[index];
        const modal = document.getElementById('postModal');

        document.getElementById('modalMeta').innerHTML = `
            <span>📅 ${post.date}</span>
            ${post.source ? `<span>• ${post.source}</span>` : ''}
        `;
        document.getElementById('modalTitle').textContent = post.title;
        document.getElementById('modalBody').innerHTML = this.renderContent(post.content);

        this.updateNavButtons();
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    // Render markdown content to HTML
    renderContent(markdown) {
        let html = markdown;

        // Decode URL-encoded image links
        html = html.replace(/!\[([^\]]*)\]\((https?:[^\s)]+)\)/g, (match, alt, url) => {
            const decodedUrl = this.decodeUrl(url);
            return `<img src="${decodedUrl}" alt="${alt}" loading="lazy">`;
        });

        // Headers
        html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

        // Bold
        html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

        // Italic
        html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

        // Links
        html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

        // Horizontal rules and emoji separators
        html = html.replace(/^—+$/gm, '<hr>');
        html = html.replace(/^✦$/gm, '<div class="emoji-separator">✦</div>');

        // Paragraphs (lines that are not empty and don't start with special characters)
        const lines = html.split('\n');
        const processedLines = lines.map(line => {
            const trimmed = line.trim();
            if (!trimmed) return '';
            if (trimmed.startsWith('<') || trimmed.startsWith('![')) return line;
            return `<p>${trimmed}</p>`;
        });
        html = processedLines.join('\n');

        return html;
    }

    // Escape HTML
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Update navigation buttons
    updateNavButtons() {
        const prevBtn = document.getElementById('modalPrev');
        const nextBtn = document.getElementById('modalNext');

        prevBtn.disabled = this.currentPostIndex === 0;
        prevBtn.style.opacity = this.currentPostIndex === 0 ? '0.5' : '1';

        nextBtn.disabled = this.currentPostIndex === this.posts.length - 1;
        nextBtn.style.opacity = this.currentPostIndex === this.posts.length - 1 ? '0.5' : '1';
    }

    // Close modal
    closeModal() {
        const modal = document.getElementById('postModal');
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }

    // Navigate posts
    navigatePost(direction) {
        const newIndex = this.currentPostIndex + direction;
        if (newIndex >= 0 && newIndex < this.posts.length) {
            this.currentPostIndex = newIndex;
            this.openModal(newIndex);
        }
    }

    // Bind events
    bindEvents() {
        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Modal close
        document.getElementById('modalClose').addEventListener('click', () => {
            this.closeModal();
        });

        document.getElementById('modalOverlay').addEventListener('click', () => {
            this.closeModal();
        });

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (!document.getElementById('postModal').classList.contains('active')) return;
            if (e.key === 'Escape') this.closeModal();
            if (e.key === 'ArrowLeft') this.navigatePost(-1);
            if (e.key === 'ArrowRight') this.navigatePost(1);
        });

        // Modal navigation
        document.getElementById('modalPrev').addEventListener('click', () => {
            this.navigatePost(-1);
        });

        document.getElementById('modalNext').addEventListener('click', () => {
            this.navigatePost(1);
        });

        // Smooth scroll for nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                const href = link.getAttribute('href');
                if (href.startsWith('#')) {
                    e.preventDefault();
                    const target = document.querySelector(href);
                    if (target) {
                        target.scrollIntoView({ behavior: 'smooth' });
                        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                        link.classList.add('active');
                    }
                }
            });
        });
    }

    // Load sample data (fallback)
    loadSampleData() {
        this.posts = [
            {
                filename: 'sample.md',
                title: '欢迎使用我的博客',
                date: new Date().toISOString().split('T')[0],
                source: '示例',
                image: null,
                excerpt: '这是一个示例文章，展示了博客的基本功能。你可以在 posts 文件夹中添加自己的 Markdown 文件。',
                content: `# 欢迎使用我的博客

这是一个示例文章，展示了博客的基本功能。

✦

## 功能特点

- 📝 支持 Markdown 格式
- 🖼️ 自动解析腾讯云图床链接
- 🌙 支持深色/浅色主题
- 📱 响应式设计
- ⌨️ 键盘导航支持

✦

## 如何添加文章

1. 将 Markdown 文件放入 \`posts\` 文件夹
2. 文件开头可以添加 YAML frontmatter：

\`\`\`yaml
---
title: 文章标题
date: 2026-02-21
source: 来源
---
\`\`\`

✦

享受你的写作之旅！🚀`,
                emoji: '🎉'
            }
        ];
    }
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    window.blogApp = new BlogApp();
});
