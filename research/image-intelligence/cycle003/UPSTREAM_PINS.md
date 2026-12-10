# Upstream revision pins — observed 2026-12-10
git ls-remote --symref HEAD on Windows, license file fetched by exact commit via GitHub. Selected source code readings in cycle002/UPSTREAM_AUDIT.md are prior blob observations, not proof of full audit at these pins. No external code vendored or executed.
| Repository | HEAD observed | License file | License blob | License |
|---|---|---|---|---|
| facebookresearch/GenEval2 | a6e82d2289e8d418f27f0adee77908b07060eea3 | LICENSE | 35cbd607a669fb1d371578ea65fdf73cfb93c2b0 | CC BY-NC 4.0 |
| Karine-Huang/T2I-CompBench | 4aa404212eb5d06e5adbcd9cee696c750d0d25a5 | License.txt | efcbf8b213ab3192d475a123efcd86b79ed0135c | MIT |
| lllyasviel/ControlNet | ed85cd1e25a5ed592f7d8178495b4483de0331bf | LICENSE | 261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64 | Apache-2.0 |
| tencent-ailab/IP-Adapter | 62e4af9d0c1ac7d5f8dd386a0ccf2211346af1a2 | LICENSE | 261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64 | Apache-2.0 |
| Comfy-Org/ComfyUI | ed3df0df89c03f5e3b94059277983993ba68a7f6 | LICENSE | f288702d2fa16d3cdf0035b15a9fcbc552cd88e7 | GPL-3.0 |
| huggingface/diffusers | 7db8167bea15e9ee2db2dc23d0436ddfa6f719a8 | LICENSE | 038e32f6445e8f265bde482613cf0d2f43d86dbc | Apache-2.0 |
Pinned source URL pattern https://github.com/{repository}/blob/{HEAD}/{license-file}. Root licenses do not settle dependency/model/data rights. GenEval2 not incorporated; no weights downloaded. Future local backend requires independently reviewed pinned environment, Pascal CUDA kernel test, memory budget and safe weight format.