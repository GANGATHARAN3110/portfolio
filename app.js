/**
 * public/js/app.js
 * Hydrates the portfolio from /api/profile (data/profile.json), manages smooth
 * scroll navigation, mobile hamburger drawer, and reduced-motion reveal animations.
 */

'use strict';

(() => {
  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * Helper to build DOM elements safely without innerHTML injection.
   */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /**
   * Creates a Material Symbols icon span.
   */
  function iconSpan(name, extraClass = '') {
    const span = el('span', `material-symbols-outlined ${extraClass}`.trim(), name);
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  /**
   * Maps tone keys ("primary", "secondary", "tertiary") to CSS utility classes.
   */
  function toneClass(tone) {
    if (tone === 'secondary') return 'tone-secondary';
    if (tone === 'tertiary') return 'tone-tertiary';
    return 'tone-primary';
  }

  function dotClass(tone) {
    if (tone === 'secondary') return 'dot-secondary';
    if (tone === 'tertiary') return 'dot-tertiary';
    return 'dot-primary';
  }

  /**
   * Renders hero copy from profile JSON.
   */
  function renderHero(profile) {
    const { meta, candidate } = profile;
    if (meta && meta.title) document.title = meta.title;

    const badge = document.getElementById('hero-badge');
    const loc = document.getElementById('hero-location');
    const name = document.getElementById('hero-name');
    const headlineWrap = document.getElementById('hero-headline-parts');
    const value = document.getElementById('hero-value');
    const linkedin = document.getElementById('hero-linkedin');

    if (badge && meta?.availabilityBadge) badge.textContent = meta.availabilityBadge;
    if (loc && candidate?.location) loc.textContent = `• ${candidate.location}`;
    if (name && candidate?.name) name.textContent = candidate.name;
    if (value && candidate?.valueStatement) value.textContent = candidate.valueStatement;
    if (linkedin && candidate?.contact?.linkedinUrl) {
      linkedin.href = candidate.contact.linkedinUrl;
    }

    if (headlineWrap && Array.isArray(candidate?.headlineParts)) {
      headlineWrap.replaceChildren();
      const toneClasses = ['hl-primary', 'hl-secondary', 'hl-muted'];
      candidate.headlineParts.forEach((part, idx) => {
        if (idx > 0) {
          const sep = el('span', 'hl-sep', '|');
          sep.setAttribute('aria-hidden', 'true');
          headlineWrap.append(sep);
        }
        headlineWrap.append(el('span', toneClasses[idx] || 'hl-muted', part));
      });
    }
  }

  /**
   * Renders About summary and 3 capability pillars.
   */
  function renderProfilePhoto(candidate) {
    const img = document.getElementById('profile-photo');
    const fallback = document.getElementById('profile-photo-fallback');
    if (!img || !fallback) return;

    const initials = fallback.querySelector('.profile-photo-initials');
    if (initials && candidate?.initials) initials.textContent = candidate.initials;
    if (candidate?.photoAlt) img.alt = candidate.photoAlt;

    const showFallback = () => {
      img.hidden = true;
      fallback.hidden = false;
    };

    if (!candidate?.photoSrc) {
      showFallback();
      return;
    }

    img.addEventListener('error', showFallback, { once: true });
    img.addEventListener(
      'load',
      () => {
        img.hidden = false;
        fallback.hidden = true;
      },
      { once: true }
    );

    img.src = candidate.photoSrc;
    if (img.complete && img.naturalWidth > 0) {
      img.hidden = false;
      fallback.hidden = true;
    }
  }

  function renderAbout(profile) {
    const lead = document.getElementById('about-lead');
    const body = document.getElementById('about-body');
    const pillarsWrap = document.getElementById('about-pillars');

    renderProfilePhoto(profile.candidate);

    if (lead && profile.candidate?.summaryLead) lead.textContent = profile.candidate.summaryLead;
    if (body && profile.candidate?.summaryBody) body.textContent = profile.candidate.summaryBody;

    if (pillarsWrap && Array.isArray(profile.pillars)) {
      pillarsWrap.replaceChildren(
        ...profile.pillars.map((pillar) => {
          const card = el('article', 'pillar-card');
          const iconBox = el('div', `icon-box ${toneClass(pillar.tone)}`);
          iconBox.append(iconSpan(pillar.icon));
          card.append(
            iconBox,
            el('span', 'pillar-title', pillar.title),
            el('p', 'pillar-desc', pillar.description)
          );
          return card;
        })
      );
    }
  }

  /**
   * Renders Experience Timeline entries.
   */
  function renderExperience(profile) {
    const container = document.getElementById('experience-timeline');
    if (!container || !Array.isArray(profile.experience)) return;

    container.replaceChildren(
      ...profile.experience.map((job) => {
        const article = el('article', 'timeline-item surface-card surface-card-lg');
        const node = el('span', 'timeline-node');
        node.setAttribute('aria-hidden', 'true');

        const header = el('div', 'exp-header');
        const left = el('div');
        const titleRow = el('div', 'exp-title-row');
        titleRow.append(
          el('h3', 'exp-role', job.role),
          el('span', 'client-pill', `Client: ${job.client}`)
        );

        const companyLine = el('div', 'exp-company');
        companyLine.append(
          el('strong', '', job.company),
          document.createTextNode(` • ${job.system}`)
        );
        left.append(titleRow, companyLine);

        const period = el('div', 'period-pill');
        period.append(iconSpan('calendar_month'), el('span', '', job.period));
        header.append(left, period);

        const highlights = el('div', 'exp-highlights-grid');
        (job.highlights || []).forEach((item) => {
          const box = el('div', 'highlight-box');
          box.append(iconSpan(item.icon, toneClass(item.tone)));
          const textWrap = el('div');
          textWrap.append(el('h4', '', item.title), el('p', '', item.description));
          box.append(textWrap);
          highlights.append(box);
        });

        article.append(
          node,
          header,
          el('p', 'exp-summary', job.summary),
          el('p', 'exp-responsibilities', job.responsibilities),
          highlights
        );
        return article;
      })
    );
  }

  /**
   * Renders featured projects as text-only cards (title, description, contributions, outcome, tags).
   */
  function renderProjects(profile) {
    const grid = document.getElementById('projects-grid');
    if (!grid || !Array.isArray(profile.projects)) return;

    grid.replaceChildren(
      ...profile.projects.map((proj) => {
        const isFlagship = Boolean(proj.flagship);
        const card = el(
          'article',
          `project-card ${isFlagship ? 'project-card-flagship' : ''}`.trim()
        );
        card.setAttribute('data-reveal', '');

        const content = el('div', 'project-content');
        const metaRow = el('div', 'project-meta-row');
        const badgeStyle = proj.id === 'lease-management-payment'
          ? 'project-badge-enterprise'
          : 'project-badge-primary';
        metaRow.append(
          el('span', `project-badge ${badgeStyle}`, proj.badge),
          el('span', 'project-subtitle', proj.subtitle)
        );

        const contributions = el('ul', 'project-contributions');
        (proj.contributions || []).forEach((item) => {
          contributions.append(el('li', '', item));
        });

        const outcomeBox = el('div', 'outcome-callout');
        outcomeBox.append(iconSpan('trending_up'));
        const outcomeInner = el('div');
        outcomeInner.append(
          el('span', 'outcome-label', 'ENGINEERING OUTCOME'),
          el('p', 'outcome-text', proj.outcome)
        );
        outcomeBox.append(outcomeInner);

        const tags = el('div', 'tag-list');
        (proj.tags || []).forEach((tag) => tags.append(el('span', 'tech-tag', tag)));

        content.append(
          metaRow,
          el('h3', 'project-title', proj.title),
          el('p', 'project-description', proj.description)
        );
        if (proj.contributions && proj.contributions.length) {
          content.append(contributions);
        }
        content.append(outcomeBox, tags);
        card.append(content);

        return card;
      })
    );
  }

  /**
   * Renders grouped Technical Skills cards.
   */
  function renderSkills(profile) {
    const grid = document.getElementById('skills-grid');
    if (!grid || !Array.isArray(profile.skillGroups)) return;

    grid.replaceChildren(
      ...profile.skillGroups.map((group) => {
        const card = el('article', 'skill-card');
        card.setAttribute('data-reveal', '');

        const top = el('div');
        const iconWrap = el('div', `skill-icon-box ${toneClass(group.tone)}`);
        iconWrap.append(iconSpan(group.icon));

        const list = el('ul', 'skill-list');
        (group.items || []).forEach((skill) => {
          const li = el('li', 'skill-item');
          const dot = el('span', `skill-dot ${dotClass(group.tone)}`);
          dot.setAttribute('aria-hidden', 'true');
          li.append(dot, el('span', '', skill));
          list.append(li);
        });

        top.append(
          iconWrap,
          el('h3', 'skill-card-title', group.title),
          el('p', 'skill-card-sub', group.subtitle),
          list
        );

        const footnote = el('div', `skill-footnote ${toneClass(group.tone)}`, group.footnote);
        card.append(top, footnote);
        return card;
      })
    );
  }

  /**
   * Renders Achievements cards, or hides the section when none are defined.
   */
  function renderAchievements(profile) {
    const section = document.getElementById('achievements');
    const grid = document.getElementById('achievements-grid');
    const hasItems = Array.isArray(profile.achievements) && profile.achievements.length > 0;

    if (!hasItems) {
      if (section) section.hidden = true;
      document
        .querySelectorAll('a[href="#achievements"]')
        .forEach((link) => {
          link.hidden = true;
        });
      return;
    }

    if (section) section.hidden = false;
    if (!grid) return;

    grid.replaceChildren(
      ...profile.achievements.map((item) => {
        const card = el('article', 'achievement-card');
        const iconBox = el('div', 'education-icon');
        iconBox.append(iconSpan(item.icon || 'emoji_events'));
        const info = el('div');
        info.append(
          el('h3', 'achievement-title', item.title),
          el('p', 'achievement-detail', item.detail),
          el('p', 'achievement-desc', item.description)
        );
        card.append(iconBox, info);
        return card;
      })
    );
  }

  /**
   * Renders Education section.
   */
  function renderEducation(profile) {
    const list = document.getElementById('education-list');
    if (!list || !Array.isArray(profile.education)) return;

    list.replaceChildren(
      ...profile.education.map((edu) => {
        const card = el('article', 'surface-card surface-card-lg education-card');
        const main = el('div', 'education-main');
        const iconBox = el('div', 'education-icon');
        iconBox.append(iconSpan('school'));

        const info = el('div');
        info.append(
          el('h3', 'education-degree', edu.degree),
          el('p', 'education-school', edu.institution)
        );
        main.append(iconBox, info);

        const period = el('div', 'period-pill', edu.period);
        card.append(main, period);
        return card;
      })
    );
  }

  /**
   * Copies text to clipboard with an execCommand fallback for non-HTTPS contexts.
   */
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }

  /**
   * Renders direct Contact cards (Email with mailto/Gmail/copy, Phone with tel/copy, LinkedIn).
   */
  function renderContact(profile) {
    const contact = profile.candidate?.contact;
    const cardsWrap = document.getElementById('contact-cards');
    if (!cardsWrap || !contact) return;

    const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contact.email)}`;

    const items = [
      {
        icon: 'mail',
        tone: 'primary',
        label: 'EMAIL DIRECTLY',
        value: contact.email,
        actions: [
          {
            type: 'link',
            href: contact.emailHref,
            text: 'Send Email',
            icon: 'arrow_forward',
            external: false
          },
          {
            type: 'link',
            href: gmailHref,
            text: 'Open Gmail',
            icon: 'open_in_new',
            external: true
          },
          {
            type: 'copy',
            copyValue: contact.email,
            text: 'Copy',
            icon: 'content_copy'
          }
        ]
      },
      {
        icon: 'phone_iphone',
        tone: 'secondary',
        label: 'MOBILE CALL',
        value: contact.phone,
        actions: [
          {
            type: 'link',
            href: contact.phoneHref,
            text: 'Call Now',
            icon: 'arrow_forward',
            external: false
          },
          {
            type: 'copy',
            copyValue: contact.phone,
            text: 'Copy',
            icon: 'content_copy'
          }
        ]
      },
      {
        icon: 'work',
        tone: 'tertiary',
        label: 'PROFESSIONAL NETWORK',
        value: contact.linkedinDisplay,
        actions: [
          {
            type: 'link',
            href: contact.linkedinUrl,
            text: 'Connect on LinkedIn',
            icon: 'open_in_new',
            external: true
          }
        ]
      }
    ];

    cardsWrap.replaceChildren(
      ...items.map((item) => {
        const card = el('article', 'contact-card');

        const top = el('div');
        const iconBox = el('div', `skill-icon-box ${toneClass(item.tone)}`);
        iconBox.append(iconSpan(item.icon));
        top.append(
          iconBox,
          el('span', 'contact-label', item.label),
          el('span', 'contact-value', item.value)
        );

        const actionsRow = el('div', 'contact-actions-row');
        item.actions.forEach((act, idx) => {
          if (act.type === 'copy') {
            const btn = el('button', 'contact-chip-btn');
            btn.type = 'button';
            btn.setAttribute('aria-label', `Copy ${act.copyValue}`);
            const labelSpan = el('span', '', act.text);
            btn.append(iconSpan(act.icon), labelSpan);
            btn.addEventListener('click', async () => {
              try {
                await copyText(act.copyValue);
                labelSpan.textContent = 'Copied!';
                btn.classList.add('is-copied');
                setTimeout(() => {
                  labelSpan.textContent = act.text;
                  btn.classList.remove('is-copied');
                }, 1800);
              } catch {
                labelSpan.textContent = 'Select & Copy';
              }
            });
            actionsRow.append(btn);
          } else {
            const link = el(
              'a',
              idx === 0
                ? `contact-action ${toneClass(item.tone)}`
                : 'contact-chip-link'
            );
            link.href = act.href;
            if (act.external) {
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
            }
            link.append(el('span', '', act.text), iconSpan(act.icon));
            actionsRow.append(link);
          }
        });

        card.append(top, actionsRow);
        return card;
      })
    );
  }

  /**
   * Ensures "Contact Me" / "Get in Touch" links smoothly reveal and highlight #contact.
   */
  function initContactJump() {
    const contactSection = document.getElementById('contact');
    if (!contactSection) return;

    document.querySelectorAll('a[href="#contact"]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        contactSection.querySelectorAll('[data-reveal]').forEach((node) => {
          node.classList.add('is-visible');
        });
        contactSection.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start'
        });

        const cards = contactSection.querySelectorAll('.contact-card');
        cards.forEach((card) => card.classList.add('is-highlighted'));
        setTimeout(() => {
          cards.forEach((card) => card.classList.remove('is-highlighted'));
        }, 1200);
      });
    });
  }

  /**
   * Initializes mobile hamburger menu behavior with keyboard and click-outside support.
   */
  function initMobileMenu() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-nav');
    if (!toggle || !drawer) return;

    const setOpen = (isOpen) => {
      toggle.setAttribute('aria-expanded', String(isOpen));
      drawer.hidden = !isOpen;
    };

    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!expanded);
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !drawer.hidden) {
        setOpen(false);
        toggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (!drawer.hidden && !drawer.contains(event.target) && !toggle.contains(event.target)) {
        setOpen(false);
      }
    });
  }

  /**
   * Highlights active section navigation links as the user scrolls.
   */
  function initActiveNavObserver() {
    const navLinks = Array.from(document.querySelectorAll('.desktop-nav .nav-link, .mobile-nav-link'));
    const sections = ['about', 'experience', 'projects', 'skills', 'achievements', 'education', 'contact']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!sections.length || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            const active = link.getAttribute('href') === `#${id}`;
            link.classList.toggle('is-active', active);
            if (active) {
              link.setAttribute('aria-current', 'page');
            } else {
              link.removeAttribute('aria-current');
            }
          });
        });
      },
      { rootMargin: '-30% 0px -55% 0px' }
    );

    sections.forEach((section) => observer.observe(section));
  }

  /**
   * Observes [data-reveal] elements for subtle entrance animations.
   */
  function initRevealAnimations() {
    const targets = document.querySelectorAll('[data-reveal]');
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      targets.forEach((node) => node.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    targets.forEach((node) => observer.observe(node));
  }

  /**
   * Bootstraps dynamic content from /api/profile and initializes UI interactions.
   */
  async function init() {
    initMobileMenu();
    initContactJump();

    try {
      const response = await fetch('/api/profile', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const profile = await response.json();

      renderHero(profile);
      renderAbout(profile);
      renderExperience(profile);
      renderProjects(profile);
      renderSkills(profile);
      renderAchievements(profile);
      renderEducation(profile);
      renderContact(profile);
    } catch (err) {
      console.error('Failed to hydrate profile from /api/profile:', err);
    }

    initRevealAnimations();
    initActiveNavObserver();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
