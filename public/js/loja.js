// tudo da loja num arquivo so, sem framework
(function () {
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]

  // menu mobile
  const burger = $('.burger')
  if (burger) burger.addEventListener('click', () => {
    const m = $('.menu')
    m.classList.toggle('aberto')
    burger.setAttribute('aria-expanded', m.classList.contains('aberto'))
  })

  // ---------- carrossel ----------
  const hero = $('.hero')
  if (hero) {
    const slides = $$('.slide', hero)
    const pontos = $$('.pontos button', hero)
    let i = 0, timer
    const ir = n => {
      i = (n + slides.length) % slides.length
      slides.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', k !== i) })
      pontos.forEach((p, k) => p.classList.toggle('on', k === i))
    }
    const play = () => { clearInterval(timer); if (slides.length > 1) timer = setInterval(() => ir(i + 1), 6500) }
    $('.seta.ant', hero)?.addEventListener('click', () => { ir(i - 1); play() })
    $('.seta.prox', hero)?.addEventListener('click', () => { ir(i + 1); play() })
    pontos.forEach((p, k) => p.addEventListener('click', () => { ir(k); play() }))
    hero.addEventListener('mouseenter', () => clearInterval(timer))
    hero.addEventListener('mouseleave', play)
    ir(0); play()
  }

  // ---------- toast ----------
  let toastT
  function toast(html) {
    let t = $('.toast')
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t) }
    t.innerHTML = html
    requestAnimationFrame(() => t.classList.add('on'))
    clearTimeout(toastT)
    toastT = setTimeout(() => t.classList.remove('on'), 3500)
  }
  const escapa = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

  // ---------- gaveta da sacola ----------
  const gaveta = $('.gaveta'), fundo = $('.gaveta-fundo')
  let ultimoFoco
  async function abrirGaveta() {
    if (!gaveta) return false
    try {
      const r = await fetch('/sacola/mini', { headers: { Accept: 'text/html' } })
      if (!r.ok) return false
      gaveta.innerHTML = await r.text()
    } catch { return false }
    ultimoFoco = document.activeElement
    fundo.hidden = false
    gaveta.setAttribute('aria-hidden', 'false')
    document.body.classList.add('travado')
    requestAnimationFrame(() => { gaveta.classList.add('on'); fundo.classList.add('on') })
    gaveta.focus()
    return true
  }
  function fecharGaveta() {
    if (!gaveta || !gaveta.classList.contains('on')) return
    gaveta.classList.remove('on'); fundo.classList.remove('on')
    gaveta.setAttribute('aria-hidden', 'true')
    document.body.classList.remove('travado')
    setTimeout(() => { fundo.hidden = true }, 300)
    ultimoFoco?.focus?.()
  }
  fundo?.addEventListener('click', fecharGaveta)
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { fecharGaveta(); $('.modal-medidas[open]')?.close() } })
  document.addEventListener('click', e => {
    if (e.target.closest('.js-fecha-gaveta')) fecharGaveta()
    // icone da sacola abre a gaveta (menos na propria sacola/checkout)
    const icone = e.target.closest('a.icone[href="/sacola"]')
    if (icone && !/^\/(sacola|checkout)/.test(location.pathname) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault()
      abrirGaveta().then(ok => { if (!ok) location.href = '/sacola' })
    }
  })

  async function addSacola(variante) {
    const r = await fetch('/sacola/adicionar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ variante, qtd: 1 }),
    })
    const d = await r.json()
    if (!r.ok) { toast(escapa(d.erro || 'Não deu certo, tente de novo.')); return false }
    $$('.js-qtd-sacola').forEach(el => { el.textContent = d.qtd; el.hidden = false; el.classList.remove('pula'); void el.offsetWidth; el.classList.add('pula') })
    const abriu = await abrirGaveta()
    if (!abriu) toast(`${escapa(d.nome)} · ${escapa(d.tamanho)} na sacola <a href="/sacola">ver sacola</a>`)
    return true
  }

  // quick add: 1o clique mostra tamanhos, 2o adiciona
  document.addEventListener('click', async e => {
    const abre = e.target.closest('.js-quick')
    if (abre) {
      const q = abre.closest('.quick')
      const tams = $$('.tam:not([disabled])', q)
      if (tams.length === 1) { addSacola(tams[0].dataset.v); return } // tamanho unico
      q.classList.add('aberto')
      tams[0]?.focus()
      return
    }
    const tam = e.target.closest('.quick .tam')
    if (tam && !tam.disabled) {
      tam.disabled = true
      await addSacola(tam.dataset.v)
      tam.disabled = false
      tam.closest('.quick').classList.remove('aberto')
    }
  })

  // favoritos
  document.addEventListener('click', async e => {
    const b = e.target.closest('.coracao')
    if (!b) return
    e.preventDefault()
    const r = await fetch('/favoritos/' + b.dataset.id, { method: 'POST', headers: { Accept: 'application/json' } })
    if (r.status === 401) { location.href = '/entrar'; return }
    const d = await r.json()
    b.setAttribute('aria-pressed', d.fav)
    b.setAttribute('aria-label', d.fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos')
  })

  // pagina do produto
  const formPdp = $('#form-pdp')
  if (formPdp) {
    const hidden = $('input[name=variante]', formPdp)
    const botao = $('.js-add', formPdp)
    const restam = $('.restam', formPdp)
    const tams = $$('.tam', formPdp)
    const escolher = t => {
      tams.forEach(x => x.setAttribute('aria-pressed', 'false'))
      t.setAttribute('aria-pressed', 'true')
      hidden.value = t.dataset.v
      $('.js-tam-escolhido', formPdp).textContent = '· ' + t.dataset.t
      const e = Number(t.dataset.e)
      restam.textContent = e === 1 ? 'Última peça nesse tamanho' : e <= 3 ? `Só restam ${e} nesse tamanho` : ''
      formPdp.classList.remove('falta-tam')
    }
    tams.forEach(t => t.addEventListener('click', () => escolher(t)))
    const livres = tams.filter(t => !t.disabled)
    if (livres.length === 1) escolher(livres[0]) // tamanho unico ja vem marcado

    const enviar = async () => {
      if (!hidden.value) {
        formPdp.classList.remove('falta-tam'); void formPdp.offsetWidth
        formPdp.classList.add('falta-tam')
        restam.textContent = 'Escolha um tamanho'
        $('#rot-tam').scrollIntoView({ behavior: 'smooth', block: 'center' })
        return
      }
      botao.disabled = true
      const txt = botao.textContent
      botao.textContent = 'Adicionando…'
      await addSacola(hidden.value)
      botao.disabled = false
      botao.textContent = txt
    }
    formPdp.addEventListener('submit', e => { e.preventDefault(); enviar() })

    // barra fixa no celular quando o botao principal sai da tela
    const barra = $('.barra-fixa')
    if (barra && 'IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        barra.hidden = en.isIntersecting || en.boundingClientRect.top > 0
      }).observe(botao)
      $('.js-barra-add', barra).addEventListener('click', enviar)
    }
  }

  // galeria: contador quando arrasta no celular
  const gal = $('.galeria')
  const cont = $('.contador b')
  if (gal && cont) gal.addEventListener('scroll', () => {
    cont.textContent = Math.round(gal.scrollLeft / gal.clientWidth) + 1
  }, { passive: true })

  // guia de medidas
  const modal = $('.modal-medidas')
  if (modal) {
    $('.js-abre-medidas')?.addEventListener('click', () => modal.showModal ? modal.showModal() : (location.href = '/p/guia-de-medidas'))
    $('.js-fecha-modal', modal).addEventListener('click', () => modal.close())
    modal.addEventListener('click', e => { if (e.target === modal) modal.close() })
  }

  const soCep = v => v.replace(/\D/g, '').slice(0, 8)
  const fmtCep = v => v.length > 5 ? v.slice(0, 5) + '-' + v.slice(5) : v
  const reais = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })

  // frete na pagina do produto
  const calc = $('.calc-frete')
  if (calc) {
    const inp = $('input', calc), resp = $('.resp', calc)
    try { inp.value = localStorage.getItem('cep') || '' } catch {}
    inp.addEventListener('input', () => { inp.value = fmtCep(soCep(inp.value)) })
    calc.addEventListener('submit', async e => {
      e.preventDefault()
      const v = soCep(inp.value)
      if (v.length !== 8) { resp.textContent = 'Digite os 8 números do CEP.'; return }
      resp.textContent = 'Calculando…'
      try {
        const end = await (await fetch(`https://viacep.com.br/ws/${v}/json/`)).json()
        if (end.erro) { resp.textContent = 'CEP não encontrado.'; return }
        const d = await (await fetch(`/api/frete-produto?uf=${end.uf}&preco=${calc.dataset.preco}`)).json()
        try { localStorage.setItem('cep', fmtCep(v)) } catch {}
        const valor = d.frete === 0 ? '<b>Frete grátis</b>' : `<b>${reais(d.frete)}</b>`
        resp.innerHTML = `${escapa(end.localidade)}/${end.uf}: ${valor} · chega em ${d.prazo} dias úteis após a postagem`
      } catch { resp.textContent = 'Não consegui calcular agora. O frete aparece no checkout.' }
    })
  }

  // newsletter sem recarregar a pagina
  $$('form.news').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault()
    const r = await fetch('/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email: f.email.value }) })
    if (r.ok) f.innerHTML = '<p class="news-ok">Prontinho! Você vai saber das novidades primeiro.</p>'
    else toast('Confere o e-mail?')
  }))

  // ---------- CEP -> endereco (ViaCEP) ----------
  const cep = $('input[name=cep]')
  if (cep) {
    const form = cep.form
    const msg = $('#cep-msg')
    const campo = n => $(`[name=${n}]`, form)
    cep.addEventListener('input', async () => {
      let v = cep.value.replace(/\D/g, '').slice(0, 8)
      cep.value = v.length > 5 ? v.slice(0, 5) + '-' + v.slice(5) : v
      if (v.length !== 8) return
      cep.classList.add('carregando')
      try {
        const r = await fetch(`https://viacep.com.br/ws/${v}/json/`)
        const d = await r.json()
        if (d.erro) { if (msg) msg.textContent = 'CEP não encontrado. Preencha o endereço manualmente.'; return }
        campo('rua').value = d.logradouro || ''
        campo('bairro').value = d.bairro || ''
        campo('cidade').value = d.localidade || ''
        campo('uf').value = d.uf || ''
        if (msg) msg.textContent = ''
        campo(d.logradouro ? 'numero' : 'rua').focus()
        campo('uf').dispatchEvent(new Event('change'))
      } catch {
        if (msg) msg.textContent = 'Não consegui buscar o CEP agora, preencha manualmente.'
      } finally {
        cep.classList.remove('carregando')
      }
    })
  }

  // mascaras simples
  $$('input[name=cpf]').forEach(i => i.addEventListener('input', () => {
    const v = i.value.replace(/\D/g, '').slice(0, 11)
    i.value = v.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }))
  $$('input[name=telefone]').forEach(i => i.addEventListener('input', () => {
    const v = i.value.replace(/\D/g, '').slice(0, 11)
    i.value = v.length > 10 ? v.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3') : v.replace(/(\d{2})(\d{0,4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '')
  }))

  // checkout: frete muda com o estado
  const uf = $('#checkout [name=uf]')
  if (uf) uf.addEventListener('change', async () => {
    const r = await fetch('/api/frete?uf=' + encodeURIComponent(uf.value))
    const d = await r.json()
    const fmt = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
    $('#frete-valor').textContent = d.frete === null ? '—' : (d.frete === 0 ? 'Grátis' : fmt(d.frete))
    $('#total-valor').textContent = fmt(d.total)
  })

  // cookies
  const ck = $('.cookies')
  if (ck) {
    let ok = false
    try { ok = localStorage.getItem('cookies-ok') === '1' } catch {}
    ck.hidden = ok
    $('button', ck).addEventListener('click', () => {
      ck.hidden = true
      try { localStorage.setItem('cookies-ok', '1') } catch {}
    })
  }
  // console.log('loja.js ok')
})()
