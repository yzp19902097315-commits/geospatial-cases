function [IDX,type] = DBSCAN(Data,MinPts,Eps)
% -------------------------------------------------------------------------
% Function: [IDX,type]=DBSCAN(GeoData,Eps,MinPts)
% Aim: 
%     Clustering the data with Density-Based Scan Algorithm with Noise (DBSCAN)
% Input: 
%     GeoData - data set (m,n); m-objects, n-variables
%     MinPts  - number of objects in a neighborhood of an object 
%               (minimal number of objects considered as a cluster)
%               注意：MinPts参数的意义-N(pi)>=MinPts,则pi为核点，其中，N(pi)包括pi本身;
%     Eps - neighborhood radius, if not known avoid this parameter or put []
% Output: 
%     IDX  - vector specifying assignment of the i-th object to certain 
%            cluster (m,1)
%     type - vector specifying type of the i-th object 
%            (core: 1, border: 0, outlier: -1)
% Example of use:
%     x=[randn(30,2)*.4;randn(40,2)*.5+ones(40,1)*[4 4]];
%     [class,type]=dbscan(x,5,[])
%     clusteringfigs('Dbscan',x,[1 2],class,type)
% References:
%     [1] M. Ester, H. Kriegel, J. Sander, X. Xu, A density-based algorithm for 
%         discovering clusters in large spatial databases with noise, proc. 
%         2nd Int. Conf. on Knowledge Discovery and Data Mining, Portland, OR, 1996, 
%         p. 226, available from: 
%         www.dbs.informatik.uni-muenchen.de/cgi-bin/papers?query=--CO
%     [2] M. Daszykowski, B. Walczak, D. L. Massart, Looking for 
%         Natural Patterns in Data. Part 1: Density Based Approach, 
%         Chemom. Intell. Lab. Syst. 56 (2001) 83-92 
% -------------------------------------------------------------------------
% Written by Michal Daszykowski
% Department of Chemometrics, Institute of Chemistry, 
% The University of Silesia
% December 2004
% http://www.chemometria.us.edu.pl

[m,n]=size(Data);
if nargin<2
    error('*** Not enough arguments(at least two).');
end
if nargin<3 || isempty(Eps)
   [Eps]=epsilon(Data,MinPts);
end
Data=[(1:m)',Data];
n = n+1;
type=zeros(m,1);
IDX=zeros(m,1);
touched=zeros(m,1);
no=1;
for i=1:m
    if touched(i)==0;
       ob = Data(i,:);
       D=distx(ob(2:n),Data(:,2:n));
       ind=find(D<=Eps);
    
       if length(ind)>1 && length(ind)<MinPts       
          type(i)=0;
          IDX(i)=0;
       end
       if length(ind)==1
          type(i)=-1;
          IDX(i)=-1;  
          touched(i)=1;
       end

       if length(ind)>=MinPts
          type(i)=1;
          IDX(ind)=ones(length(ind),1)*max(no);          
          while ~isempty(ind)
                ob=Data(ind(1),:);
                touched(ind(1))=1;
                ind(1)=[];
                D=distx(ob(2:n),Data(:,2:n)); 
                i1=find(D<=Eps);
     
                if length(i1)>1
                   IDX(i1)=no;
                   if length(i1)>=MinPts
                      type(ob(1))=1;
                   else
                      type(ob(1))=0;
                   end

                   for j=1:length(i1)
                       if touched(i1(j))==0
                          touched(i1(j))=1;
                          ind = [ind; i1(j)];   % 深度优先搜索
                          % ind=[i1(j); ind];   % 广度优先搜索
                          IDX(i1(j))=no;
                       end                    
                   end
                end
          end
          no=no+1; 
       end
   end
end

i1=find(IDX==0);
IDX(i1)=-1;
type(i1)=-1;
IDX=IDX+1; % 最小0，噪声为0；

% 取出较小的簇，置为噪声；
ClusterID=no;
MINPTS=2000;
if ClusterID>0
    clearnIDX = zeros(ClusterID,1);
    for i=1:(ClusterID)
        clusID=(IDX==i);
        if(sum(clusID)<=MINPTS)
            clearnIDX(i)=i;
        end
    end
    clearnIDX = clearnIDX(clearnIDX~=0);
    for i=1:length(clearnIDX)
        clus_id=clearnIDX(i);
        IDX(IDX==clus_id)=0;
    end
    class = unique(IDX(IDX~=0));
    classnums=length(class);
    for c=1:classnums
        IDX(IDX==class(c))=c;
    end
end

% figure
figure('Position',[678,215,560,420]);
scattx(Data(:,1:2), IDX);
set(gca, 'FontSize', 12, 'FontWeight','bold');
title('Clusters detected by DBSC');
xlabel('X');
ylabel('Y');

drawnow;
end % // DBSCAN()




%% epsilon()
function [Eps]=epsilon(x,k)
% Function: [Eps]=epsilon(x,k)
%
% Aim: 
% Analytical way of estimating neighborhood radius for DBSCAN
%
% Input: 
% x - data matrix (m,n); m-objects, n-variables
% k - number of objects in a neighborhood of an object
% (minimal number of objects considered as a cluster)
[m,n]=size(x);
Eps=((prod(max(x)-min(x))*k*gamma(.5*n+1))/(m*sqrt(pi.^n))).^(1/n);
end % // epsilon()



%% distx()
function D=distx(X,Set)
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
% 函数：计算一个点与集合中各点的距离
%       D=distx(X,Set)
% 输入：
%       X -- 元素；
%       Set -- 元素的集合；
% 输出：
%       距离
% 引用：
%      MATLAB内部函数；
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%

[m,n]=size(Set);
if(n==1)
    D=abs(ones(m,1)*X-Set);
elseif(n>1)
    D=sqrt(sum((ones(m,1)*X-Set).^2,2));
end
end % // distx()


