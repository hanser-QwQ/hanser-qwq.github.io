<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";
import { url } from "@utils/url-utils.ts";
import { tick } from "svelte";
import { projects } from "@/data/projects";
import type { SearchResult } from "@/global";

type Pagefind = {
	options: (options: { excerptLength: number }) => Promise<void>;
	filters: () => Promise<Record<string, unknown>>;
	search: (query: string) => Promise<{
		results: Array<{ data: () => Promise<SearchResult> }>;
	}>;
};

const searchLabel = i18n(I18nKey.search);
const pagefindUrl = url("/pagefind/pagefind.js");
let keyword = "";
let isOpen = false;
let status: "idle" | "loading" | "ready" | "unavailable" = "idle";
let articles: SearchResult[] = [];
let latestSearch = 0;
let pagefindPromise: Promise<Pagefind> | undefined;
let desktopInput: HTMLInputElement;
let mobileInput: HTMLInputElement;
let mobileButton: HTMLButtonElement;
let panel: HTMLDivElement;

$: query = keyword.trim().toLowerCase();
$: matchingProjects = query
	? projects.filter(({ title, description, keywords }) =>
			[title, description, keywords].some((text) =>
				text.toLowerCase().includes(query),
			),
		)
	: [];
$: void searchArticles(query);

async function loadPagefind(): Promise<Pagefind> {
	const pagefind: Pagefind = await import(/* @vite-ignore */ pagefindUrl);
	await pagefind.options({ excerptLength: 20 });
	await pagefind.filters();
	return pagefind;
}

async function searchArticles(query: string) {
	const request = ++latestSearch;
	articles = [];
	if (!query || import.meta.env.DEV) {
		status = query ? "unavailable" : "idle";
		return;
	}

	status = "loading";
	// Pagefind can keep waiting internally if the index fails while initializing.
	const timeout = setTimeout(() => {
		if (request === latestSearch) status = "unavailable";
	}, 8000);

	try {
		pagefindPromise ??= loadPagefind().catch((error: unknown) => {
			pagefindPromise = undefined;
			throw error;
		});
		const pagefind = await pagefindPromise;
		if (request !== latestSearch) return;
		const { results } = await pagefind.search(query);
		if (request !== latestSearch) return;
		const matches = await Promise.all(results.map((item) => item.data()));
		if (request !== latestSearch) return;
		articles = matches;
		status = "ready";
	} catch (error) {
		if (request !== latestSearch) return;
		console.error("Article search failed:", error);
		status = "unavailable";
	} finally {
		clearTimeout(timeout);
	}
}

async function toggleMobileSearch() {
	isOpen = !isOpen;
	if (!isOpen) return;
	await tick();
	if (isOpen) mobileInput?.focus();
}

function handleOutsideClick(event: MouseEvent) {
	if (!(event.target instanceof Element)) return;
	if (!event.target.closest("#search-panel, #search-bar, #search-switch"))
		isOpen = false;
}

function handleEscape(event: KeyboardEvent) {
	if (event.key !== "Escape" || !isOpen) return;
	if (event.target instanceof Node && panel?.contains(event.target)) {
		const control = mobileButton?.offsetParent ? mobileButton : desktopInput;
		control?.focus();
	}
	isOpen = false;
}
</script>

<svelte:window on:click={handleOutsideClick} on:keydown={handleEscape} />

<div id="search-bar" class="hidden lg:flex transition-all items-center h-11 mr-2 rounded-lg
      bg-black/[0.04] hover:bg-black/[0.06] focus-within:bg-black/[0.06]
      dark:bg-white/5 dark:hover:bg-white/10 dark:focus-within:bg-white/10"
>
    <Icon icon="material-symbols:search" class="absolute text-[1.25rem] pointer-events-none ml-3 transition my-auto text-black/30 dark:text-white/30"></Icon>
    <input type="search" aria-label={searchLabel} placeholder={searchLabel} aria-controls="search-panel"
           bind:this={desktopInput} bind:value={keyword} on:focus={() => (isOpen = true)} on:input={() => (isOpen = true)}
           class="transition-all pl-10 pr-2 text-sm bg-transparent outline-0
         h-full w-40 active:w-60 focus:w-60 text-75"
    />
</div>

<button type="button" on:click={toggleMobileSearch} aria-label={searchLabel} aria-controls="search-panel"
        aria-expanded={isOpen} id="search-switch" bind:this={mobileButton}
        class="btn-plain scale-animation lg:!hidden rounded-lg w-11 h-11 active:scale-90">
    <Icon icon="material-symbols:search" class="text-[1.25rem]"></Icon>
</button>

<div id="search-panel" bind:this={panel} hidden={!isOpen}
     class="float-panel search-panel absolute md:w-[30rem] top-20 left-4 md:left-[unset] right-4 shadow-xl p-2 {query ? '' : 'lg:hidden'}">
    <div class="flex items-center relative lg:hidden transition-all h-11 rounded-xl
      bg-black/[0.04] hover:bg-black/[0.06] focus-within:bg-black/[0.06]
      dark:bg-white/5 dark:hover:bg-white/10 dark:focus-within:bg-white/10"
    >
        <Icon icon="material-symbols:search" class="absolute text-[1.25rem] pointer-events-none ml-3 transition my-auto text-black/30 dark:text-white/30"></Icon>
        <input type="search" aria-label={searchLabel} placeholder={searchLabel}
               bind:this={mobileInput} bind:value={keyword}
               class="pl-10 pr-2 h-full w-full rounded-lg text-sm bg-transparent text-75"
        />
    </div>

    {#each matchingProjects as project (project.url)}
        <a href={project.url} target="_blank" rel="external noopener" data-no-swup on:click={() => (isOpen = false)}
           class="group block rounded-xl px-3 py-2 hover:bg-[var(--btn-plain-bg-hover)]">
            <div class="flex flex-wrap items-center gap-2">
                <span class="text-90 font-bold group-hover:text-[var(--primary)]">{project.title}</span>
                <span class="text-75 rounded-md bg-[var(--btn-regular-bg)] px-2 py-0.5 text-xs">外链</span>
            </div>
            <div class="text-75 mt-0.5 text-sm">{project.description}</div>
        </a>
    {/each}

    {#each articles as item (item.url)}
        <a href={item.url} on:click={() => (isOpen = false)}
           class="group block rounded-xl px-3 py-2 hover:bg-[var(--btn-plain-bg-hover)]">
            <div class="text-90 font-bold group-hover:text-[var(--primary)]">{item.meta.title}</div>
            <div class="text-75 text-sm">{@html item.excerpt}</div>
        </a>
    {/each}

    {#if status === "loading"}
        <p role="status" class="text-75 px-3 py-2 text-sm">正在搜索文章…</p>
    {:else if status === "unavailable"}
        <p role="status" class="text-75 px-3 py-2 text-sm">
            {import.meta.env.DEV ? "文章搜索在构建后的预览中可用。" : "文章搜索暂不可用，请稍后再试。"}
        </p>
    {:else if status === "ready" && matchingProjects.length === 0 && articles.length === 0}
        <p role="status" class="text-75 px-3 py-2 text-sm">未找到结果，试试其他关键词。</p>
    {/if}
</div>

<style>
  .search-panel {
    max-height: calc(100vh - 100px);
    overflow-y: auto;
  }
</style>
