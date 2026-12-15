const audioPlayer = document.getElementById('audio-player');
const trackButtons = Array.from(document.querySelectorAll('#tracklist button[data-track]'));
const playButton = document.getElementById('play-track');
const progress = document.getElementById('track-progress');
const progressFill = progress?.querySelector('span');
const playerNote = document.getElementById('player-note');
let trackIndex = 0;

function formatTime(seconds) {
	if (!Number.isFinite(seconds)) return '0:00';
	const minutes = Math.floor(seconds / 60);
	return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function setTrack(index, autoplay = false) {
	if (!audioPlayer || trackButtons.length === 0) return;
	trackIndex = (index + trackButtons.length) % trackButtons.length;
	const selected = trackButtons[trackIndex];
	document.getElementById('now-playing').textContent = selected.dataset.trackTitle;
	trackButtons.forEach((button, buttonIndex) => button.classList.toggle('active', buttonIndex === trackIndex));
	audioPlayer.pause();
	audioPlayer.removeAttribute('src');
	audioPlayer.load();
	progressFill.style.width = '0%';
	progress.setAttribute('aria-valuenow', '0');
	playButton.textContent = '▶';
	playButton.setAttribute('aria-label', 'Play selected song');
	playerNote.textContent = `Ready: ${selected.dataset.trackTitle}`;
	if (autoplay) startPlayback();
}

async function startPlayback() {
	if (!audioPlayer || trackButtons.length === 0) return;
	try {
		const selected = trackButtons[trackIndex];
		if (audioPlayer.getAttribute('src') !== selected.dataset.trackSrc) {
			audioPlayer.src = selected.dataset.trackSrc;
			audioPlayer.load();
		}
		await audioPlayer.play();
	} catch {
		playerNote.textContent = 'Could not load this track. Add its audio file to public/assets/audio/.';
	}
}

if (audioPlayer && trackButtons.length > 0) {
	setTrack(0);
	document.getElementById('tracklist').addEventListener('click', event => {
		const button = event.target.closest('button[data-track]');
		if (button) setTrack(Number(button.dataset.track), true);
	});
	document.getElementById('prev-track').addEventListener('click', () => setTrack(trackIndex - 1, true));
	document.getElementById('next-track').addEventListener('click', () => setTrack(trackIndex + 1, true));
	playButton.addEventListener('click', () => {
		if (audioPlayer.paused) startPlayback();
		else audioPlayer.pause();
	});
	audioPlayer.addEventListener('play', () => {
		playButton.textContent = '⏸';
		playButton.setAttribute('aria-label', 'Pause selected song');
		playerNote.textContent = 'Now playing';
	});
	audioPlayer.addEventListener('pause', () => {
		playButton.textContent = '▶';
		playButton.setAttribute('aria-label', 'Play selected song');
	});
	audioPlayer.addEventListener('timeupdate', () => {
		const percent = audioPlayer.duration ? (audioPlayer.currentTime / audioPlayer.duration) * 100 : 0;
		progressFill.style.width = `${percent}%`;
		progress.setAttribute('aria-valuenow', String(Math.round(percent)));
		playerNote.textContent = `${formatTime(audioPlayer.currentTime)} / ${formatTime(audioPlayer.duration)}`;
	});
	audioPlayer.addEventListener('ended', () => setTrack(trackIndex + 1, true));
	audioPlayer.addEventListener('error', () => {
		playerNote.textContent = 'Could not load this track. Add its audio file to public/assets/audio/.';
	});
	function seek(event) {
		if (!Number.isFinite(audioPlayer.duration) || audioPlayer.duration === 0) return;
		const bounds = progress.getBoundingClientRect();
		const percent = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
		audioPlayer.currentTime = percent * audioPlayer.duration;
	}
	progress.addEventListener('click', seek);
	progress.addEventListener('keydown', event => {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		const step = audioPlayer.duration ? audioPlayer.duration / 100 : 0;
		audioPlayer.currentTime = Math.max(0, Math.min(audioPlayer.duration || 0, audioPlayer.currentTime + (event.key === 'ArrowRight' ? step : -step)));
	});
}

const boardList = document.getElementById('board-list');
const savedPosts = JSON.parse(localStorage.getItem('ahe-board-posts') || '[]');
function addPost(name, message, save) {
	if (!boardList) return;
	const li = document.createElement('li'),
		icon = document.createElement('div'),
		body = document.createElement('div'),
		b = document.createElement('b'),
		small = document.createElement('small'),
		p = document.createElement('p');
	icon.className = 'board-icon';
	icon.textContent = '✦';
	b.textContent = name;
	small.textContent = 'From this browser';
	p.textContent = message;
	body.append(b, small, p);
	li.append(icon, body);
	boardList.append(li);
	if (save) {
		savedPosts.push({
			name,
			message
		});
		localStorage.setItem('ahe-board-posts', JSON.stringify(savedPosts.slice(-30)))
	}
}
savedPosts.forEach(x => addPost(x.name, x.message, false));
const boardForm = document.getElementById('board-form');
if (boardForm) {
	boardForm.addEventListener('submit', e => {
		e.preventDefault();
		const name = document.getElementById('board-name'),
			message = document.getElementById('board-message');
		addPost(name.value.trim(), message.value.trim(), true);
		message.value = '';
		boardList.lastElementChild.scrollIntoView({
			behavior: 'smooth',
			block: 'nearest'
		})
	});
}
const chatForm = document.getElementById('chat-form');
if (chatForm) {
	const chatInput = document.getElementById('chat-input');
	const chatStatus = document.getElementById('chat-status');
	const draftKey = 'ahe-discord-message-draft';
	chatInput.value = localStorage.getItem(draftKey) || '';
	chatInput.addEventListener('input', () => localStorage.setItem(draftKey, chatInput.value));
	chatForm.addEventListener('submit', async event => {
		event.preventDefault();
		const message = chatInput.value.trim();
		if (!message) return;
		localStorage.setItem(draftKey, message);
		const invite = chatForm.dataset.discordInvite;
		if (!invite) {
			chatStatus.textContent = 'Add the Discord invite link to finish connecting this room.';
			return;
		}
		// Open during the submit gesture so browsers do not block the new tab.
		window.open(invite, '_blank', 'noopener,noreferrer');
		try {
			await navigator.clipboard.writeText(message);
			chatStatus.textContent = 'Message copied! Paste it into the Discord chat after you join.';
		} catch {
			chatStatus.textContent = 'Your draft is saved here. Copy it before pasting into Discord.';
		}
	});
}
const discordServerCard = document.getElementById('discord-server-card');
if (discordServerCard) {
	const serverName = document.getElementById('discord-server-name');
	const presenceCount = document.getElementById('discord-presence-count');
	const serverNote = document.getElementById('discord-server-note');
	const onlineFriends = document.getElementById('discord-online-friends');
	const serverUpdated = document.getElementById('discord-server-updated');
	const widgetDataUrl = 'https://discord.com/api/guilds/1536825871875178568/widget.json';
	const statusLabels = { online: 'online', idle: 'away', dnd: 'do not disturb', offline: 'offline' };
	fetch(widgetDataUrl)
		.then(response => {
			if (!response.ok) throw new Error('Discord widget data is unavailable.');
			return response.json();
		})
		.then(data => {
			serverName.textContent = data.name || 'Heartwell Discord';
			presenceCount.textContent = Number.isFinite(data.presence_count) ? data.presence_count.toLocaleString() : '—';
			const members = Array.isArray(data.members) ? data.members : [];
			const priority = { online: 0, idle: 1, dnd: 2, offline: 3 };
			members
				.filter(member => member && member.username && member.status !== 'offline')
				.sort((a, b) => (priority[a.status] ?? 4) - (priority[b.status] ?? 4))
				.slice(0, 10)
				.forEach(member => {
					const card = document.createElement('div');
					const avatar = document.createElement(member.avatar_url ? 'img' : 'span');
					const copy = document.createElement('span');
					const name = document.createElement('span');
					const status = document.createElement('span');
					card.className = 'online-friend';
					if (member.avatar_url) {
						avatar.src = member.avatar_url;
						avatar.alt = '';
						avatar.loading = 'lazy';
					} else {
						avatar.className = 'online-friend-avatar';
						avatar.textContent = member.username.slice(0, 1).toUpperCase();
					}
					copy.className = 'online-friend-copy';
					name.className = 'online-friend-name';
					name.textContent = member.username;
					status.className = 'online-friend-status';
					status.dataset.status = member.status || 'online';
					status.textContent = statusLabels[member.status] || 'around';
					copy.append(name, status);
					card.append(avatar, copy);
					onlineFriends.append(card);
				});
			serverNote.textContent = members.length
				? 'A few familiar faces currently hanging out in the server:'
				: 'Be the first to say hi in the Heartwell server!';
			serverUpdated.textContent = 'Live from Discord · refresh the page for an update';
		})
		.catch(() => {
			serverNote.textContent = 'Live server details could not load right now.';
			serverUpdated.textContent = 'You can still visit the server using the button below.';
		});
}
const modal = document.getElementById('modal'),
	content = document.getElementById('modal-content');
let returnFocus;
function closeModal() {
	modal.classList.remove('open');
	modal.classList.remove('photo-modal');
	returnFocus?.focus()
}
document.addEventListener('click', event => {
	const button = event.target.closest('[data-modal]');
	if (!button) return;
	returnFocus = button;
	document.getElementById('modal-title').textContent = button.dataset.title;
	content.replaceChildren();
	modal.classList.toggle('photo-modal', button.dataset.modal === 'photo');
	if (button.dataset.modal === 'photo' && button.dataset.image) {
		const img = document.createElement('img');
		img.src = button.dataset.image;
		img.alt = button.querySelector('img')?.alt || button.dataset.title;
		img.className = 'photo-modal-image';
		content.append(img);
	} else if (button.dataset.modal === 'video' && button.dataset.videoId) {
		const frame = document.createElement('iframe');
		frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(button.dataset.videoId)}?autoplay=1`;
		frame.title = button.dataset.title;
		frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
		frame.allowFullscreen = true;
		content.append(frame);
	} else if (button.dataset.modal === 'merch') {
		if (button.dataset.image) {
			const img = document.createElement('img');
			img.src = button.dataset.image;
			img.alt = button.dataset.imageAlt || button.dataset.title + ' artwork';
			content.append(img);
		}
		if (button.dataset.detail) {
			const detail = document.createElement('p');
			detail.className = 'merch-detail';
			detail.textContent = button.dataset.detail;
			content.append(detail);
		}
		if (button.dataset.soldOut === 'true' || button.dataset.lowStockMessage) {
			const stockNote = document.createElement('p');
			stockNote.className = `merch-stock-message${button.dataset.soldOut === 'true' ? ' sold-out' : ''}`;
			stockNote.textContent = button.dataset.soldOut === 'true' ? 'Sold out' : button.dataset.lowStockMessage;
			content.append(stockNote);
		}
		const buyButton = document.createElement('div');
		buyButton.className = 'shopify-buy-button';
		buyButton.dataset.shopifyProduct = button.dataset.shopifyProduct || '';
		if (!buyButton.dataset.shopifyProduct) {
			if (button.dataset.productUrl) {
				const shopLink = document.createElement('a');
				shopLink.className = 'shopify-product-link';
				shopLink.href = button.dataset.productUrl;
				shopLink.textContent = 'Shop this item on Shopify »';
				buyButton.append(shopLink);
			} else {
				const note = document.createElement('p');
				note.className = 'shopify-placeholder';
				note.textContent = 'This item is not available in the Shopify catalog yet.';
				buyButton.append(note);
			}
		}
		content.append(buyButton)
	}
	modal.classList.add('open');
	document.getElementById('modal-close').focus()
});
document.getElementById('modal-close').onclick = closeModal;
modal.addEventListener('click', e => {
	if (e.target === modal)
		closeModal()
});
document.addEventListener('keydown', e => {
	if (e.key === 'Escape' && modal.classList.contains('open'))
		closeModal()
});
document.querySelectorAll('[data-photo-carousel]').forEach(carousel => {
	const slides = Array.from(carousel.querySelectorAll('[data-photo-slide]'));
	const previous = carousel.querySelector('[data-photo-previous]');
	const next = carousel.querySelector('[data-photo-next]');
	const count = carousel.querySelector('[data-photo-count]');
	if (!slides.length || !previous || !next || !count) return;
	let start = 0;
	const update = () => {
		slides.forEach((slide, index) => {
			slide.hidden = index < start || index >= start + 2;
		});
		const end = Math.min(start + 2, slides.length);
		count.textContent = `${start + 1}–${end} of ${slides.length}`;
		previous.disabled = start === 0;
		next.disabled = end === slides.length;
	};
	previous.addEventListener('click', () => {
		start = Math.max(0, start - 2);
		update();
	});
	next.addEventListener('click', () => {
		start = Math.min(Math.max(0, slides.length - 2), start + 2);
		update();
	});
	update();
});
document.querySelectorAll('[data-merch-carousel]').forEach(carousel => {
	const track = carousel.querySelector('[data-merch-track]');
	const previous = carousel.querySelector('[data-merch-previous]');
	const next = carousel.querySelector('[data-merch-next]');
	const controls = carousel.querySelector('[data-merch-controls]');
	const count = carousel.querySelector('[data-merch-count]');
	if (!track || !previous || !next || !controls || !count) return;
	let pageSize = 1;
	let currentPage = 0;
	const update = () => {
		const firstItem = track.firstElementChild;
		const itemWidth = firstItem?.getBoundingClientRect().width || 0;
		const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
		const step = itemWidth + gap;
		pageSize = step ? Math.max(1, Math.round((track.clientWidth + gap) / step)) : 1;
		const total = track.children.length;
		const pageCount = Math.ceil(total / pageSize);
		const firstVisible = step ? Math.max(0, Math.round(track.scrollLeft / step)) : 0;
		currentPage = Math.min(pageCount - 1, Math.floor(firstVisible / pageSize));
		controls.hidden = !carousel.classList.contains('has-overflow') || pageCount <= 1;
		previous.disabled = currentPage <= 0;
		next.disabled = currentPage >= pageCount - 1;
		count.textContent = total
			? `${firstVisible + 1}–${Math.min(firstVisible + pageSize, total)} of ${total}`
			: '';
	};
	previous.addEventListener('click', () => track.scrollTo({ left: Math.max(0, currentPage - 1) * pageSize * (track.firstElementChild?.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0)), behavior: 'smooth' }));
	next.addEventListener('click', () => track.scrollTo({ left: (currentPage + 1) * pageSize * (track.firstElementChild?.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0)), behavior: 'smooth' }));
	track.addEventListener('scroll', update, { passive: true });
	window.addEventListener('resize', update);
	update();
	carousel.shopifyCarouselUpdate = update;
});

const merchCarousel = document.querySelector('[data-merch-carousel]');
if (merchCarousel) {
	const track = merchCarousel.querySelector('[data-merch-track]');
	const status = document.querySelector('[data-merch-status]');
	const shopUrl = new URL('/', merchCarousel.dataset.shopifyEndpoint).origin;
	const storefrontToken = merchCarousel.dataset.shopifyPublicToken;
	const limitedStockThreshold = 5;
	const inventoryFields = storefrontToken ? `
			variants(first: 100) {
				nodes {
					availableForSale
					quantityAvailable
					selectedOptions { name value }
				}
			}` : '';
	const query = `query MerchProducts($after: String) {
		products(first: 50, after: $after) {
			nodes {
				id
				title
				handle
				availableForSale
				featuredImage {
					url
					altText
				}
				${inventoryFields}
			}
			pageInfo {
				hasNextPage
				endCursor
			}
		}
	}`;
	async function loadShopifyProducts() {
		const products = [];
		let after = null;
		let hasNextPage = true;
		while (hasNextPage) {
			const response = await fetch(merchCarousel.dataset.shopifyEndpoint, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...(storefrontToken ? { 'X-Shopify-Storefront-Access-Token': storefrontToken } : {})
				},
				body: JSON.stringify({ query, variables: { after } })
			});
			const result = await response.json();
			const connection = result.data?.products;
			if (!response.ok || result.errors || !Array.isArray(connection?.nodes)) {
				throw new Error('Unable to load Shopify products');
			}
			products.push(...connection.nodes);
			hasNextPage = Boolean(connection.pageInfo?.hasNextPage);
			const nextCursor = connection.pageInfo?.endCursor;
			if (hasNextPage && (!nextCursor || nextCursor === after)) {
				throw new Error('Shopify returned an invalid pagination cursor');
			}
			after = nextCursor;
		}
		return products;
	}
	loadShopifyProducts()
		.then(products => {
			if (!products.length) {
				status.textContent = 'No products are available in the Shopify catalog yet.';
				track.replaceChildren();
				merchCarousel.shopifyCarouselUpdate?.();
				return;
			}
			const cards = products.filter(product => product?.handle && product?.title).map(product => {
				const card = document.createElement('article');
				const button = document.createElement('button');
				const image = document.createElement('img');
				const imageWrap = document.createElement('span');
				const title = document.createElement('h3');
				const url = new URL(`/products/${encodeURIComponent(product.handle)}`, shopUrl);
				const soldOut = product.availableForSale === false;
				const lowStockVariants = (product.variants?.nodes || []).filter(variant =>
					variant.availableForSale && Number.isFinite(variant.quantityAvailable) &&
					variant.quantityAvailable > 0 && variant.quantityAvailable <= limitedStockThreshold
				);
				card.className = 'product';
				imageWrap.className = 'product-image-wrap';
				button.className = 'product-open';
				button.type = 'button';
				button.dataset.modal = 'merch';
				button.dataset.title = product.title;
				button.dataset.image = product.featuredImage?.url || '';
				button.dataset.imageAlt = product.featuredImage?.altText || product.title;
				button.dataset.detail = '';
				button.dataset.productUrl = url.href;
				button.dataset.soldOut = String(soldOut);
				if (lowStockVariants.length) {
					button.dataset.lowStockMessage = lowStockVariants.length === 1
						? `Limited supply: ${lowStockVariants[0].quantityAvailable} left${lowStockVariants[0].selectedOptions?.length ? ` (${lowStockVariants[0].selectedOptions.map(option => option.value).join(' / ')})` : ''}.`
						: `Limited supply: ${lowStockVariants.map(variant => `${variant.selectedOptions?.map(option => option.value).join(' / ') || 'Option'} (${variant.quantityAvailable} left)`).join(', ')}.`;
				}
				button.setAttribute('aria-label', `View ${product.title}`);
				if (product.featuredImage?.url) {
					image.src = product.featuredImage.url;
					image.alt = product.featuredImage.altText || product.title;
					image.loading = 'lazy';
					imageWrap.append(image);
				}
				if (soldOut) {
					const badge = document.createElement('span');
					badge.className = 'product-stock-badge sold-out-badge';
					badge.textContent = 'Sold out';
					imageWrap.append(badge);
				}
				button.append(imageWrap);
				title.textContent = product.title;
				button.append(title);
				card.append(button);
				return card;
			});
			if (cards.length) {
				track.replaceChildren(...cards);
				merchCarousel.classList.toggle('has-overflow', cards.length > 4);
				track.scrollLeft = 0;
				status.textContent = '';
				merchCarousel.shopifyCarouselUpdate?.();
			} else {
				throw new Error('Shopify returned no displayable products');
			}
		})
		.catch(() => {
			status.textContent = 'Shopify products could not load right now. Showing the featured merch instead.';
		});
}
if (document.modelContext?.registerTool) {
	for (const tool of [{
		name: 'post_message_board',
		title: 'Post to message board',
		description: 'Add a message to this browser’s Heartwell message board demo.',
		inputSchema: {
			type: 'object',
			properties: {
				name: {
					type: 'string'
				},
				message: {
					type: 'string'
				}
			},
			required: ['name', 'message'],
			additionalProperties: false
		},
		execute(input) {
			const name = String(input?.name || '').trim(),
				message = String(input?.message || '').trim();
			if (!name || name.length > 24 || !message || message.length > 280)
				throw Error('Use a name up to 24 characters and a message up to 280 characters.');
			addPost(name, message, true);
			return {
				posted: true,
				name,
				message
			}
		}
	}, {
		name: 'send_chat_message',
		title: 'Send chat message',
		description: 'Send a message as guest_2006 in this browser’s Heartwell chat demo.',
		inputSchema: {
			type: 'object',
			properties: {
				message: {
					type: 'string'
				}
			},
			required: ['message'],
			additionalProperties: false
		},
		execute(input) {
			const message = String(input?.message || '').trim();
			if (!message || message.length > 200)
				throw Error('Use a message up to 200 characters.');
			addChat(message, true);
			return {
				sent: true,
				screenName: 'guest_2006',
				message
			}
		}
	}]) {
		try {
			Promise.resolve(document.modelContext.registerTool({
				...tool,
				annotations: {
					readOnlyHint: false,
					untrustedContentHint: false
				}
			})).catch(() => { })
		} catch { }
	}
}
