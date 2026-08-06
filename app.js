// CONFIGURAÇÃO DO FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyAW5Yy5rbCdmaP4ZPtsExoi7i5jb8WQYAI",
  authDomain: "ballo-arquitetura.firebaseapp.com",
  projectId: "ballo-arquitetura",
  storageBucket: "ballo-arquitetura.firebasestorage.app",
  messagingSenderId: "799986332493",
  appId: "1:799986332493:web:01e00dce6222e2901b7d04",
  measurementId: "G-C82BDS66C9"
};

let db = null;
let projectsCol = null;

try {
  if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    projectsCol = db.collection("projects");
  }
} catch(e) {
  console.warn("Banco de dados indisponível no momento.");
}

let projectsData = [];
let currentFilter = "TODOS";
let isAuthenticated = false;

const TARGET_EMAIL = "marinaags2016@gmail.com";
const TARGET_PASS = "43305408@gaS";

// OTIMIZADOR DE IMAGEM HD (MANTÉM QUALIDADE DE ARQUITETURA E CABE NO PLANO GRATUITO)
function compressForFirestore(file, maxWidth = 1920, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Mantém a proporção e preserva alta resolução
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Exporta em WebP com alta fidelidade de detalhes e texto ultra leve
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

// CONVERTE FOTO DE CAPA LOCAL (COM COMPRESSÃO AUTOMÁTICA EM HD)
async function convertMainFile(inputElement) {
  const file = inputElement.files[0];
  const statusText = document.getElementById('status-upload-main');
  if (!file) return;

  statusText.innerText = "⏳ Processando foto de capa em HD...";
  statusText.style.color = "#ffaa00";

  try {
    const base64Opt = await compressForFirestore(file);
    document.getElementById('np-image').value = base64Opt;
    statusText.innerText = `✓ Foto "${file.name}" otimizada com sucesso!`;
    statusText.style.color = "#00ff66";
  } catch (err) {
    statusText.innerText = "❌ Erro ao ler o arquivo.";
    statusText.style.color = "#ff5555";
  }
}

// CONVERTE MÚLTIPLAS FOTOS DA GALERIA LOCAL (COM COMPRESSÃO AUTOMÁTICA EM HD)
async function convertGalleryFiles(inputElement) {
  const files = Array.from(inputElement.files);
  const statusText = document.getElementById('status-upload-gallery');
  if (!files.length) return;

  statusText.innerText = `⏳ Otimizando ${files.length} fotos em HD para o banco...`;
  statusText.style.color = "#ffaa00";

  try {
    const compressedImages = await Promise.all(
      files.map(file => compressForFirestore(file))
    );
    document.getElementById('np-gallery').value = compressedImages.join('|||');
    statusText.innerText = `✓ ${files.length} fotos da galeria prontas para envio!`;
    statusText.style.color = "#00ff66";
  } catch (err) {
    statusText.innerText = "❌ Erro ao processar as fotos da galeria.";
    statusText.style.color = "#ff5555";
  }
}

// TRANSIÇÃO DE ENTRADA BENCA
function runIntroAnimation() {
  document.body.style.overflow = 'hidden';

  const tl = gsap.timeline({
    onComplete: () => {
      document.body.style.overflow = 'auto';
    }
  });

  tl.to("#pl-logo", {
    x: "0vw",
    duration: 1.2,
    ease: "power3.out"
  });

  tl.to({}, { duration: 0.2 });

  tl.to("#preloader", {
    yPercent: -100,
    duration: 1.1,
    ease: "power4.inOut"
  });

  tl.to("#main-header", { opacity: 1, duration: 0.8, ease: "power2.out" }, "-=0.5")
    .to("#hero-tag", { opacity: 0.8, y: 0, duration: 0.8, ease: "power3.out" }, "-=0.6")
    .to("#hero-title", { opacity: 1, y: 0, duration: 1, ease: "power3.out" }, "-=0.6");
}

document.addEventListener("DOMContentLoaded", () => {
  runIntroAnimation();

  if (projectsCol) {
    projectsCol.onSnapshot((snapshot) => {
      projectsData = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      renderPublicSite();
      if (isAuthenticated) renderAdminTable();
    }, (err) => {
      console.error("Erro no banco:", err);
    });
  } else {
    renderPublicSite();
  }
});

function renderPublicSite() {
  const filterContainer = document.getElementById('dynamic-filters');
  if(!filterContainer) return;

  const categories = ["TODOS", ...new Set(projectsData.map(p => p.category ? p.category.toUpperCase() : ''))];
  filterContainer.innerHTML = categories.map(cat => `
    <button class="filter-btn ${cat === currentFilter ? 'active' : ''}" onclick="setFilter('${cat}')">${cat}</button>
  `).join('');

  const container = document.getElementById('projects-container');
  const filtered = currentFilter === "TODOS" ? projectsData : projectsData.filter(p => p.category && p.category.toUpperCase() === currentFilter);
  
  if (filtered.length === 0) {
    container.innerHTML = `<p style="grid-column: span 12; color: var(--text-muted); font-size: 0.9rem; padding: 4rem 0;">Nenhum projeto cadastrado no banco de dados ainda. Acesse o Painel Admin para publicar.</p>`;
  } else {
    container.innerHTML = filtered.map(p => `
      <article class="project-card gsap-reveal" 
               onclick="openProjectModal('${p.id}')"
               onmouseenter="document.getElementById('custom-cursor').classList.add('active')"
               onmouseleave="document.getElementById('custom-cursor').classList.remove('active')">
        <div class="img-wrapper">
          <span class="hover-badge">Ver Projeto</span>
          <img src="${p.image}" alt="${p.title}">
        </div>
        <h3>${p.title}</h3>
        <p style="font-size:0.8rem; color:var(--text-muted); font-weight:300; margin-top:0.2rem">${p.category} — ${p.year || ''}</p>
      </article>
    `).join('');
  }

  initScrollAnimations();
}

function setFilter(cat) { 
  currentFilter = cat; 
  renderPublicSite(); 
}

function openProjectModal(id) {
  const cursor = document.getElementById('custom-cursor');
  if (cursor) cursor.classList.remove('active');

  const project = projectsData.find(p => p.id === id);
  if(!project) return;

  document.getElementById('pm-header-title').innerText = project.title;
  document.getElementById('pm-header-category').innerText = project.category;
  document.getElementById('pm-title').innerText = project.title;
  document.getElementById('pm-desc').innerText = project.desc || 'Descrição em breve.';
  document.getElementById('pm-location').innerText = project.location || 'Belo Horizonte, MG';
  document.getElementById('pm-area').innerText = project.area || '—';
  document.getElementById('pm-year').innerText = project.year || '';
  document.getElementById('pm-photo').innerText = project.photo || '—';

  const galleryContainer = document.getElementById('pm-gallery');
  let allImages = [project.image];
  if (project.gallery) {
    let extraImgs = Array.isArray(project.gallery) ? project.gallery : project.gallery.split('|||');
    extraImgs.forEach(imgUrl => {
      if (imgUrl !== project.image && imgUrl.trim() !== '') {
        allImages.push(imgUrl.trim());
      }
    });
  }

  galleryContainer.innerHTML = allImages.map(imgUrl => `<img src="${imgUrl}" alt="${project.title}">`).join('');

  document.getElementById('project-modal').style.display = 'block';
  document.body.style.overflow = 'hidden';
}

function closeProjectModal() {
  document.getElementById('project-modal').style.display = 'none';
  document.body.style.overflow = 'auto';
}

function renderAdminTable() {
  const tbody = document.getElementById('admin-table-body');
  if(!tbody) return;

  tbody.innerHTML = projectsData.map(p => `
    <tr>
      <td><img src="${p.image}" class="thumb"></td>
      <td style="font-weight:500;">${p.title}</td>
      <td style="color:#aaa;">${p.category}</td>
      <td style="color:#aaa;">${p.year || ''}</td>
      <td><span class="status-badge">${p.status || 'Publicado'}</span></td>
      <td style="text-align:right;">
        <button class="action-btn edit-btn" onclick="editProject('${p.id}')">Editar</button>
        <button class="action-btn" onclick="deleteProject('${p.id}')">Excluir</button>
      </td>
    </tr>
  `).join('');

  document.getElementById('stat-total').innerText = projectsData.length;
  document.getElementById('stat-published').innerText = projectsData.filter(p => p.status === "Publicado" || !p.status).length;
  document.getElementById('stat-drafts').innerText = projectsData.filter(p => p.status === "Rascunho").length;
}

function editProject(id) {
  const project = projectsData.find(p => p.id === id);
  if (!project) return;

  document.getElementById('edit-project-id').value = project.id;
  document.getElementById('np-title').value = project.title;
  document.getElementById('np-category').value = project.category;
  document.getElementById('np-location').value = project.location || '';
  document.getElementById('np-area').value = project.area || '';
  document.getElementById('np-photo').value = project.photo || '';
  document.getElementById('np-desc').value = project.desc || '';
  document.getElementById('np-image').value = project.image;
  
  const extraGallery = project.gallery ? (Array.isArray(project.gallery) ? project.gallery.join('|||') : project.gallery) : '';
  document.getElementById('np-gallery').value = extraGallery;

  document.getElementById('form-title-heading').innerText = "Editar Projeto";
  document.getElementById('form-submit-btn').innerText = "Salvar Alterações";

  showAdminView('new');
}

function resetAndShowNewForm() {
  document.getElementById('project-form').reset();
  document.getElementById('edit-project-id').value = '';
  document.getElementById('np-image').value = '';
  document.getElementById('np-gallery').value = '';
  document.getElementById('status-upload-main').innerText = "Nenhum arquivo selecionado";
  document.getElementById('status-upload-main').style.color = "#888";
  document.getElementById('status-upload-gallery').innerText = "Nenhum arquivo selecionado";
  document.getElementById('status-upload-gallery').style.color = "#888";

  document.getElementById('form-title-heading').innerText = "Cadastrar Projeto";
  document.getElementById('form-submit-btn').innerText = "Publicar no Site";
  showAdminView('new');
}

async function deleteProject(id) {
  if(confirm('Tem certeza que deseja remover este projeto?')) {
    if (projectsCol) {
      await projectsCol.doc(id).delete();
    }
  }
}

// EVENTO DE SUBMISSÃO DO FORMULÁRIO COM GRAVAÇÃO TRATADA
document.getElementById('project-form').addEventListener('submit', async function(e) {
  e.preventDefault();
  
  const submitBtn = document.getElementById('form-submit-btn');
  const mainImgUrl = document.getElementById('np-image').value;

  if (!mainImgUrl) {
    alert("Por favor, selecione uma foto de capa para o projeto.");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.innerText = "Gravando no Banco...";

  const editId = document.getElementById('edit-project-id').value;
  const extraGalleryRaw = document.getElementById('np-gallery').value;
  const extraGalleryUrls = extraGalleryRaw 
    ? extraGalleryRaw.split('|||').filter(url => url.trim() !== '') 
    : [];

  const fullGallery = [mainImgUrl, ...extraGalleryUrls];

  const payload = {
    title: document.getElementById('np-title').value,
    category: document.getElementById('np-category').value,
    location: document.getElementById('np-location').value,
    area: document.getElementById('np-area').value,
    photo: document.getElementById('np-photo').value,
    desc: document.getElementById('np-desc').value,
    year: new Date().getFullYear().toString(),
    status: "Publicado",
    image: mainImgUrl,
    gallery: fullGallery
  };

  try {
    if (projectsCol) {
      if (editId) {
        await projectsCol.doc(editId).update(payload);
      } else {
        await projectsCol.add(payload);
      }
      alert("🚀 Projeto salvo com sucesso!");
    } else {
      alert("⚠️ Erro: Conexão com o Firebase não foi inicializada.");
    }

    showAdminView('list');
    resetAndShowNewForm();
  } catch (error) {
    console.error("Erro no Firestore:", error);
    alert("❌ O conjunto de fotos ultrapassou o limite de 1MB do documento do Firestore. Tente enviar um lote ligeiramente menor de fotos por vez.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = editId ? "Salvar Alterações" : "Publicar no Site";
  }
});

window.addEventListener('scroll', () => {
  const header = document.querySelector('header');
  if (window.scrollY > 50) header.classList.add('scrolled');
  else header.classList.remove('scrolled');
});

const customCursor = document.getElementById('custom-cursor');
document.addEventListener('mousemove', (e) => {
  if (customCursor) {
    customCursor.style.left = `${e.clientX}px`;
    customCursor.style.top = `${e.clientY}px`;
  }
});

function initScrollAnimations() {
  gsap.registerPlugin(ScrollTrigger);
  gsap.utils.toArray('.gsap-reveal').forEach(element => {
    gsap.fromTo(element, 
      { opacity: 0, y: 50, scale: 0.96 }, 
      { opacity: 1, y: 0, scale: 1, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: element, start: "top 85%", toggleActions: "play none none reverse" } }
    );
  });
  gsap.fromTo('.gsap-reveal-img', 
    { opacity: 0, scale: 0.92 }, 
    { opacity: 1, scale: 1, duration: 1.4, ease: "power2.out", scrollTrigger: { trigger: '.gsap-reveal-img', start: "top 80%" } }
  );
}

function openLogin() {
  document.getElementById('login-error-msg').style.display = 'none';
  if(isAuthenticated) {
    document.getElementById('admin-panel').style.display = 'block';
  } else {
    document.getElementById('login-modal').style.display = 'flex';
  }
}

function closeLogin() { 
  document.getElementById('login-modal').style.display = 'none';
  document.getElementById('login-error-msg').style.display = 'none';
}

document.getElementById('login-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const emailInput = document.getElementById('login-email').value.trim().toLowerCase();
  const passInput = document.getElementById('login-pass').value.trim();
  const errorMsg = document.getElementById('login-error-msg');

  if (emailInput === TARGET_EMAIL && passInput === TARGET_PASS) {
    isAuthenticated = true;
    errorMsg.style.display = 'none';
    closeLogin();
    renderAdminTable();
    document.getElementById('admin-panel').style.display = 'block';
    this.reset();
  } else {
    errorMsg.style.display = 'block';
  }
});

function logoutAdmin() {
  isAuthenticated = false;
  document.getElementById('admin-panel').style.display = 'none';
}

function showAdminView(view) {
  document.getElementById('view-list').style.display = view === 'list' ? 'block' : 'none';
  document.getElementById('view-new').style.display = view === 'new' ? 'block' : 'none';
}
