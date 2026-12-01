<script>
  import { goto } from '$app/navigation';
  import Landing from '$lib/Landing.svelte';
</script>

<svelte:head><title>Agencia Gerontológica Integral — Ciudad Juárez</title></svelte:head>

<Landing onAcceso={() => goto('/')} />
